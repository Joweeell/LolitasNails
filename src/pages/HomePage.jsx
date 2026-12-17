import { useEffect, useRef, useState } from 'react';
import flatpickr from 'flatpickr';
import { Spanish } from 'flatpickr/dist/l10n/es.js';
import 'flatpickr/dist/flatpickr.min.css';
import AlertModal from '../components/AlertModal.jsx';
import ServiceCard from '../components/ServiceCard.jsx';
import { DEFAULT_CONFIG, SERVICE_ICONS } from '../data/defaultConfig.js';
import { fetchSiteConfig } from '../services/firebase.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  createCustomerAppointment,
  getAvailableTimes,
} from '../services/customerAppointments.js';
import { isAvailableDate } from '../utils/availabilityDays.js';
import { formatChileanPhone, getChileanLocalNumber } from '../utils/phone.js';

const FORMSPREE_URL = 'https://formspree.io/f/xaqzlbvn';
const OWNER_WHATSAPP = '56948941658';

function formatDate(date) {
  return date.toLocaleDateString('es-CL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

function mergeConfig(remoteConfig) {
  return {
    ...DEFAULT_CONFIG,
    ...remoteConfig,
    textos: { ...DEFAULT_CONFIG.textos, ...remoteConfig?.textos },
    servicios: remoteConfig?.servicios?.length ? remoteConfig.servicios : DEFAULT_CONFIG.servicios,
    diasDisponibles: Array.isArray(remoteConfig?.diasDisponibles)
      ? remoteConfig.diasDisponibles
      : DEFAULT_CONFIG.diasDisponibles,
    horarios: remoteConfig?.horarios?.length ? remoteConfig.horarios : DEFAULT_CONFIG.horarios,
  };
}

export default function HomePage() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [selectedService, setSelectedService] = useState(null);
  const [fecha, setFecha] = useState('');
  const [horas, setHoras] = useState([]);
  const [hora, setHora] = useState('');
  const [horasStatus, setHorasStatus] = useState('');
  const [modalMessage, setModalMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [successDetail, setSuccessDetail] = useState('');
  const [whatsappUrl, setWhatsappUrl] = useState('');
  const [notificationWarning, setNotificationWarning] = useState('');
  const [bookingName, setBookingName] = useState('');
  const [bookingPhone, setBookingPhone] = useState('');
  const [isDarkMode, setIsDarkMode] = useState(
    () => window.localStorage.getItem('lolitas-theme') === 'dark',
  );
  const { user, profile, authLoading, profileLoading, profileError } = useAuth();
  const dateInput = useRef(null);

  useEffect(() => {
    setBookingName(profile?.nombre || user?.displayName || '');
    setBookingPhone(getChileanLocalNumber(profile?.telefono));
  }, [profile, user]);

  useEffect(() => {
    document.documentElement.dataset.theme = isDarkMode ? 'dark' : 'light';
    window.localStorage.setItem('lolitas-theme', isDarkMode ? 'dark' : 'light');
  }, [isDarkMode]);

  useEffect(() => {
    if (!user || !dateInput.current) return undefined;
    const picker = flatpickr(dateInput.current, {
      locale: Spanish,
      dateFormat: 'Y-m-d',
      altInput: true,
      altFormat: 'l, j \\de F',
      minDate: 'today',
      disableMobile: true,
      disable: [(date) => !config.diasDisponibles.includes(date.getDay())],
      onChange: (_dates, dateString) => {
        setFecha(dateString);
        setHora('');
      },
    });

    return () => picker.destroy();
  }, [user, config.diasDisponibles]);

  useEffect(() => {
    if (fecha && !isAvailableDate(fecha, config.diasDisponibles)) {
      setFecha('');
      setHora('');
    }
  }, [fecha, config.diasDisponibles]);

  useEffect(() => {
    let active = true;
    fetchSiteConfig()
      .then((remoteConfig) => {
        if (active && remoteConfig) setConfig(mergeConfig(remoteConfig));
      })
      .catch((error) => {
        console.error('No se pudo cargar la configuración de Firebase:', error);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!fecha || !user) {
      setHoras([]);
      setHorasStatus('');
      return undefined;
    }

    setHorasStatus('Consultando disponibilidad...');
    getAvailableTimes(fecha, config.horarios || DEFAULT_CONFIG.horarios)
      .then((availableSlots) => {
        const availableCount = availableSlots.filter((slot) => !slot.reservada).length;
        setHoras(availableSlots);
        setHorasStatus(
          `${availableCount} hora${availableCount === 1 ? '' : 's'} disponible${availableCount === 1 ? '' : 's'} ese día`,
        );
      })
      .catch((error) => {
        console.error('No se pudo consultar la disponibilidad:', error);
        setHoras([]);
        setHorasStatus(
          /permission|denied/i.test(`${error.code || ''} ${error.message || ''}`)
            ? 'Firebase denegó el acceso a los horarios. Publica las reglas de base de datos indicadas en el proyecto.'
            : 'Error al cargar disponibilidad. Intenta de nuevo.',
        );
      });
  }, [fecha, config.horarios, user]);

  function chooseService(service) {
    setSelectedService(service);
    document.getElementById('reserva')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function reserve(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const nombre = bookingName.trim();
    const telefono = bookingPhone.trim();
    const nota = String(formData.get('nota') || '').trim();

    if (!user) {
      setModalMessage('Inicia sesión para reservar una hora.');
      return;
    }
    if (!selectedService) {
      setModalMessage('Selecciona un servicio antes de continuar.');
      document.getElementById('servicios')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (!nombre || !telefono || !fecha || !hora) {
      setModalMessage('Por favor completa nombre, teléfono, fecha y hora antes de confirmar.');
      return;
    }

    setIsSubmitting(true);
    const fechaFormateada = formatDate(new Date(`${fecha}T00:00:00`));
    const payload = {
      nombre,
      telefono: formatChileanPhone(telefono),
      servicio: selectedService.nombre,
      precio: selectedService.precio,
      fecha: fechaFormateada,
      hora,
      nota: nota || '—',
    };

    try {
      await createCustomerAppointment(user, {
        ...payload,
        dateKey: fecha,
      });

      const ownerMessage = [
        'NUEVA RESERVA - LOLITAS NAILS',
        '',
        `Cliente: ${nombre}`,
        `Teléfono: ${payload.telefono}`,
        `Servicio: ${selectedService.nombre}`,
        `Precio: ${selectedService.precio}`,
        `Fecha: ${fechaFormateada}`,
        `Hora: ${hora}`,
        ...(nota ? [`Nota: ${nota}`] : []),
      ].join('\n');
      const whatsappUrl = new URL(`https://wa.me/${OWNER_WHATSAPP}`);
      whatsappUrl.searchParams.set('text', ownerMessage);
      setWhatsappUrl(whatsappUrl.toString());
      setSuccessDetail(
        `${selectedService.nombre} · ${fechaFormateada} a las ${hora} — ¡Te esperamos, ${nombre}!`,
      );
      setIsComplete(true);
      document.getElementById('success')?.scrollIntoView({ behavior: 'smooth', block: 'center' });

      try {
        const emailResponse = await fetch(FORMSPREE_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            ...payload,
            email: user.email,
            _subject: `💅 Nueva reserva — ${nombre} · ${selectedService.nombre}`,
          }),
        });
        if (!emailResponse.ok) throw new Error(`Formspree respondió ${emailResponse.status}`);
      } catch (emailError) {
        console.error('La reserva se guardó, pero no se pudo enviar el correo:', emailError);
        setNotificationWarning('La reserva quedó guardada, pero no se pudo enviar el correo de aviso.');
      }
    } catch (error) {
      console.error('No se pudo completar la reserva:', error);
      setModalMessage(error.message || 'No se pudo guardar la reserva. Revisa la conexión con Firebase.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <nav>
        <a href="#" className="nav-logo">
          <img src="https://i.imgur.com/0nJdg7A.png" alt="LolitasNails" style={{ height: 72, width: 72, objectFit: 'contain' }} />
          <span className="nav-name">LolitasNails</span>
        </a>
        <div className="nav-actions">
          <a href="#reserva" className="nav-cta">Reservar hora</a>
          <a className="nav-cta nav-account" href="/cuenta.html">
            <i className={`ti ${user ? 'ti-user-check' : 'ti-login'}`} aria-hidden="true" />
            {authLoading ? 'Cuenta' : user ? 'Mi cuenta' : 'Iniciar sesión'}
          </a>
          <button
            className="theme-toggle"
            type="button"
            onClick={() => setIsDarkMode((current) => !current)}
            aria-label={isDarkMode ? 'Cambiar a modo día' : 'Cambiar a modo noche'}
            aria-pressed={isDarkMode}
            title={isDarkMode ? 'Cambiar a modo día' : 'Cambiar a modo noche'}
          >
            <i className={`ti ${isDarkMode ? 'ti-sun' : 'ti-moon'}`} aria-hidden="true" />
            <span>{isDarkMode ? 'Modo día' : 'Modo noche'}</span>
          </button>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-eyebrow">
          <i className="ti ti-sparkles" aria-hidden="true" />
          <span>{config.textos.eyebrow}</span>
        </div>
        <h1 dangerouslySetInnerHTML={{ __html: config.textos.titulo }} />
        <p>{config.textos.descripcion}</p>
        <div className="hero-actions">
          <a href="#reserva" className="btn-primary">
            <i className="ti ti-calendar" aria-hidden="true" /> Reservar ahora
          </a>
          <a href="#servicios" className="btn-secondary">Ver servicios</a>
        </div>
      </section>

      <div className="stats-strip">
        <div className="stat"><div className="stat-number">500+</div><div className="stat-label">Clientes felices</div></div>
        <div className="stat"><div className="stat-number">{config.servicios.length}</div><div className="stat-label">Servicios disponibles</div></div>
        <div className="stat"><div className="stat-number">3+</div><div className="stat-label">Años de experiencia</div></div>
      </div>

      <section className="section" id="servicios">
        <div className="section-inner">
          <p className="section-label">Nuestros servicios</p>
          <h2 className="section-title">Elige lo que más te gusta</h2>
          <div className="services-grid">
            {config.servicios.map((service, index) => (
              <ServiceCard
                key={`${service.nombre}-${index}`}
                service={service}
                icon={SERVICE_ICONS[index % SERVICE_ICONS.length]}
                selected={selectedService === service}
                onSelect={() => chooseService(service)}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="reserva">
        <div className="section-inner">
          <p className="section-label">Agenda tu hora</p>
          <h2 className="section-title">Reserva en minutos</h2>
          <div className="selected-summary">
            <i className="ti ti-info-circle" aria-hidden="true" />
            {selectedService ? (
              <>
                <span>Servicio seleccionado:</span>
                <span className="pill">{selectedService.nombre}</span>
                <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-tertiary)' }}>
                  {selectedService.precio} · {selectedService.duracion}
                </span>
              </>
            ) : <span>Selecciona un servicio arriba para continuar</span>}
          </div>

          <form onSubmit={reserve}>
            {authLoading ? (
              <p className="account-help">Comprobando sesión...</p>
            ) : !user ? (
              <div className="booking-login-card">
                <p>Inicia sesión o crea una cuenta para reservar y administrar tus citas.</p>
                <a className="btn-primary" href="/cuenta.html">Iniciar sesión / Crear cuenta</a>
              </div>
            ) : (
              <>
                {profileError && <p className="account-error" role="alert">{profileError}</p>}
                <div className="booking-grid">
                  <div className="field-group">
                    <label htmlFor="nombre">Nombre completo</label>
                    <input id="nombre" name="nombre" type="text" placeholder="Tu nombre" value={bookingName} onChange={(event) => setBookingName(event.target.value)} required />
                  </div>
                  <div className="field-group">
                    <label htmlFor="telefono">Teléfono</label>
                    <div className="phone-input">
                      <span>+56</span>
                      <input id="telefono" name="telefono" type="tel" placeholder="9 1234 5678" value={bookingPhone} onChange={(event) => setBookingPhone(event.target.value)} required />
                    </div>
                  </div>
                  <div className="field-group">
                    <label htmlFor="fecha">Fecha</label>
                    <input ref={dateInput} id="fecha" type="text" placeholder="Selecciona una fecha" readOnly style={{ cursor: 'pointer' }} />
                  </div>
                  <div className="field-group">
                    <label htmlFor="hora">Hora disponible</label>
                    <select id="hora" value={hora} onChange={(event) => setHora(event.target.value)} disabled={!fecha || Boolean(horasStatus.startsWith('Consultando')) || profileLoading}>
                      <option value="">{fecha ? 'Elige una hora' : 'Selecciona una fecha primero'}</option>
                      {horas.map((slot) => (
                        <option key={slot.hora} value={slot.hora} disabled={slot.reservada}>
                          {slot.hora} — {slot.reservada ? 'Ocupada' : 'Disponible'}
                        </option>
                      ))}
                    </select>
                    {horasStatus && (
                      <span className="hours-status" style={{ color: horasStatus.startsWith('Error') ? '#e24b4a' : 'var(--accent)' }}>
                        {horasStatus}
                      </span>
                    )}
                  </div>
                  <div className="field-group full">
                    <label htmlFor="nota">Nota (opcional)</label>
                    <textarea id="nota" name="nota" placeholder="Diseño que quieres, alergias, o cualquier detalle..." />
                  </div>
                </div>
                {!isComplete && (
                  <button className="btn-reserve" type="submit" disabled={isSubmitting || profileLoading}>
                    <i className="ti ti-calendar-check" aria-hidden="true" />
                    {isSubmitting ? 'Enviando...' : 'Confirmar reserva'}
                  </button>
                )}
              </>
            )}
          </form>

          {isComplete && (
            <div className="success-msg visible" id="success">
              <i className="ti ti-circle-check" />
              <h3>¡Reserva confirmada!</h3>
              <p>{successDetail}</p>
              {whatsappUrl && (
                <a className="btn-secondary success-whatsapp" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                  <i className="ti ti-brand-whatsapp" aria-hidden="true" />
                  Avisar a Lolitas por WhatsApp
                </a>
              )}
              {notificationWarning && <p className="account-error" role="status">{notificationWarning}</p>}
            </div>
          )}
        </div>
      </section>

      <footer>
        <p>© 2026 <strong>LolitasNails</strong> · Hecho con amor 💅 · Santiago, Chile · Desarrollado por <strong>Joweell</strong></p>
      </footer>
      <AlertModal message={modalMessage} onClose={() => setModalMessage('')} />
    </>
  );
}
