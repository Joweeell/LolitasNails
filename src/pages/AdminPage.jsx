import { useEffect, useState } from 'react';
import {
  getIdTokenResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { DEFAULT_CONFIG } from '../data/defaultConfig.js';
import { fetchAdminDashboard } from '../services/adminDashboard.js';
import { auth, fetchSiteConfig, saveSiteConfig } from '../services/firebase.js';
import { WEEKDAYS } from '../utils/availabilityDays.js';

const currencyFormatter = new Intl.NumberFormat('es-CL', {
  style: 'currency',
  currency: 'CLP',
  maximumFractionDigits: 0,
});

function phoneLink(phone) {
  return String(phone || '').replace(/[^\d+]/g, '');
}

function appointmentDateKey(appointment) {
  if (appointment.dateKey) return appointment.dateKey;
  const date = new Date(appointment.startsAt);
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatDashboardDate(dateKey) {
  return new Date(`${dateKey}T12:00:00`).toLocaleDateString('es-CL', {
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
    servicios: remoteConfig?.servicios || DEFAULT_CONFIG.servicios,
    diasDisponibles: Array.isArray(remoteConfig?.diasDisponibles)
      ? remoteConfig.diasDisponibles
      : DEFAULT_CONFIG.diasDisponibles,
    horarios: remoteConfig?.horarios || DEFAULT_CONFIG.horarios,
  };
}

export default function AdminPage() {
  const [email, setEmail] = useState('adminlolitas@gmail.com');
  const [password, setPassword] = useState('');
  const [isDarkMode, setIsDarkMode] = useState(
    () => window.localStorage.getItem('lolitas-theme') === 'dark',
  );
  const [authenticated, setAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginError, setLoginError] = useState('');
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [dashboard, setDashboard] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState('');
  const [selectedReservationDate, setSelectedReservationDate] = useState('all');
  const [newTime, setNewTime] = useState('');
  const [saveStatus, setSaveStatus] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    document.documentElement.dataset.theme = isDarkMode ? 'dark' : 'light';
    window.localStorage.setItem('lolitas-theme', isDarkMode ? 'dark' : 'light');
  }, [isDarkMode]);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setAuthLoading(true);

      if (!user) {
        setAuthenticated(false);
        setAuthLoading(false);
        return;
      }

      try {
        const token = await getIdTokenResult(user, true);
        if (token.claims.admin !== true) {
          await signOut(auth);
          if (active) {
            setAuthenticated(false);
            setLoginError('Esta cuenta no tiene permisos de administrador.');
          }
          return;
        }

        if (active) {
          setAuthenticated(true);
          setLoginError('');
        }
      } catch (error) {
        console.error('No se pudo verificar el acceso administrativo:', error);
        if (active) {
          setAuthenticated(false);
          setLoginError('No se pudo verificar el acceso. Inténtalo de nuevo.');
        }
        try {
          await signOut(auth);
        } catch (signOutError) {
          console.error('No se pudo cerrar la sesión no verificada:', signOutError);
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authenticated) return undefined;
    let active = true;
    fetchSiteConfig()
      .then((remoteConfig) => {
        if (active && remoteConfig) setConfig(mergeConfig(remoteConfig));
      })
      .catch((error) => {
        console.error('No se pudo cargar la configuración de Firebase:', error);
        if (active) setSaveStatus('No se pudo cargar la configuración');
      });

    return () => {
      active = false;
    };
  }, [authenticated]);

  useEffect(() => {
    if (!authenticated) return undefined;
    let active = true;
    setDashboardLoading(true);
    setDashboardError('');
    fetchAdminDashboard()
      .then((result) => {
        if (active) setDashboard(result);
      })
      .catch((error) => {
        console.error('No se pudo cargar el resumen del negocio:', error);
        if (active) setDashboardError('No se pudo cargar el dashboard. Revisa las reglas de Firebase.');
      })
      .finally(() => {
        if (active) setDashboardLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authenticated]);

  async function login(event) {
    event.preventDefault();
    setAuthLoading(true);
    setLoginError('');
    try {
      await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      setPassword('');
    } catch (error) {
      console.error('No se pudo iniciar sesión en el panel administrativo:', error);
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found') {
        setLoginError('El correo o la contraseña no son correctos.');
      } else if (error.code === 'auth/too-many-requests') {
        setLoginError('Demasiados intentos. Espera un momento e inténtalo de nuevo.');
      } else {
        setLoginError('No se pudo iniciar sesión. Revisa la configuración de Firebase.');
      }
      setAuthLoading(false);
    }
  }

  async function logout() {
    try {
      await signOut(auth);
      setPassword('');
      setLoginError('');
      window.location.replace('/');
    } catch (error) {
      console.error('No se pudo cerrar la sesión administrativa:', error);
      setSaveStatus('No se pudo cerrar la sesión');
    }
  }

  function updateText(field, value) {
    setConfig((current) => ({
      ...current,
      textos: { ...current.textos, [field]: value },
    }));
  }

  function updateService(index, field, value) {
    setConfig((current) => ({
      ...current,
      servicios: current.servicios.map((service, serviceIndex) =>
        serviceIndex === index ? { ...service, [field]: value } : service,
      ),
    }));
  }

  function addService() {
    setConfig((current) => ({
      ...current,
      servicios: [...current.servicios, { nombre: '', descripcion: '', precio: '', duracion: '' }],
    }));
  }

  function removeService(index) {
    setConfig((current) => ({
      ...current,
      servicios: current.servicios.filter((_service, serviceIndex) => serviceIndex !== index),
    }));
  }

  function addTime() {
    if (!newTime || config.horarios.includes(newTime)) return;
    setConfig((current) => ({
      ...current,
      horarios: [...current.horarios, newTime].sort(),
    }));
    setNewTime('');
  }

  function removeTime(time) {
    setConfig((current) => ({
      ...current,
      horarios: current.horarios.filter((slot) => slot !== time),
    }));
  }

  function toggleAvailableDay(day) {
    setConfig((current) => {
      const currentDays = current.diasDisponibles;
      if (currentDays.includes(day) && currentDays.length === 1) return current;
      return {
        ...current,
        diasDisponibles: currentDays.includes(day)
          ? currentDays.filter((availableDay) => availableDay !== day)
          : [...currentDays, day],
      };
    });
  }

  async function save() {
    setSaveStatus('Guardando...');
    try {
      await saveSiteConfig(config);
      setSaveStatus('✓ Guardado correctamente');
      setToast('✓ Cambios guardados');
      window.setTimeout(() => setSaveStatus(''), 3000);
      window.setTimeout(() => setToast(''), 2500);
    } catch (error) {
      console.error('No se pudo guardar la configuración de Firebase:', error);
      setSaveStatus('✗ Error al guardar');
    }
  }

  const upcomingAppointments = dashboard?.upcomingAppointments || [];
  const upcomingDates = [...new Set(upcomingAppointments.map(appointmentDateKey))].sort();
  const visibleUpcomingAppointments = selectedReservationDate === 'all'
    ? upcomingAppointments
    : upcomingAppointments.filter(
      (appointment) => appointmentDateKey(appointment) === selectedReservationDate,
    );

  if (!authenticated) {
    return (
      <div className="login-wrap">
        <form className="login-box" onSubmit={login}>
          <div className="login-logo"><i className="ti ti-shield-lock" /></div>
          <h1>Panel Admin</h1>
          <p>LolitasNails — Acceso restringido</p>
          <input
            type="email"
            autoComplete="username"
            placeholder="Correo electrónico"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-label="Correo electrónico"
            required
          />
          <input
            type="password"
            autoComplete="current-password"
            placeholder="Contraseña"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-label="Contraseña"
            required
          />
          <button className="btn" type="submit" disabled={authLoading}>
            {authLoading ? 'Verificando…' : 'Entrar'}
          </button>
          {loginError && <p className="error-msg" role="alert">{loginError}</p>}
        </form>
      </div>
    );
  }

  return (
    <div className="panel">
      <div className="topbar">
        <div className="topbar-left">
          <div className="topbar-logo"><i className="ti ti-sparkles" /></div>
          <div><h1>Panel Admin</h1><span>LolitasNails</span></div>
        </div>
        <div className="topbar-actions">
          <button
            className="btn btn-sm btn-secondary admin-theme-toggle"
            type="button"
            onClick={() => setIsDarkMode((current) => !current)}
            aria-label={isDarkMode ? 'Cambiar a modo día' : 'Cambiar a modo noche'}
            aria-pressed={isDarkMode}
            title={isDarkMode ? 'Cambiar a modo día' : 'Cambiar a modo noche'}
          >
            <i className={`ti ${isDarkMode ? 'ti-sun' : 'ti-moon'}`} aria-hidden="true" />
            <span>{isDarkMode ? 'Modo día' : 'Modo noche'}</span>
          </button>
          <button className="btn btn-sm btn-secondary" onClick={logout} type="button">
            <i className="ti ti-logout" /> Salir
          </button>
        </div>
      </div>

      <main className="content">
        <section className="dashboard-overview" aria-labelledby="dashboard-title">
          <div className="dashboard-heading">
            <div>
              <h2 id="dashboard-title">Resumen de la tienda</h2>
              <p>Citas, ingresos estimados y actividad de tus clientes.</p>
            </div>
            <span>{new Date().toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          </div>

          {dashboardError && <p className="dashboard-error" role="alert">{dashboardError}</p>}

          <div className="dashboard-metrics">
            <article className="dashboard-metric">
              <span>Citas de hoy</span>
              <strong>{dashboardLoading ? '…' : dashboard?.todayCount ?? '—'}</strong>
              <small>Reservas confirmadas</small>
            </article>
            <article className="dashboard-metric">
              <span>Ingresos del mes</span>
              <strong>{dashboardLoading ? '…' : dashboard ? currencyFormatter.format(dashboard.monthlyIncome) : '—'}</strong>
              <small>Estimado por citas confirmadas</small>
            </article>
            <article className="dashboard-metric">
              <span>Clientes con reservas</span>
              <strong>{dashboardLoading ? '…' : dashboard?.customerCount ?? '—'}</strong>
              <small>Clientes únicos con reservas confirmadas</small>
            </article>
            <article className="dashboard-metric">
              <span>Próximas citas</span>
              <strong>{dashboardLoading ? '…' : dashboard?.upcomingAppointments.length ?? '—'}</strong>
              <small>Próximas reservas confirmadas</small>
            </article>
          </div>

          <div className="dashboard-details">
            <section className="section-card dashboard-card">
              <div className="section-header">
                <h2><i className="ti ti-calendar" /> Próximas reservas</h2>
                {upcomingDates.length > 0 && (
                  <label className="dashboard-day-filter">
                    <span>Filtrar por día</span>
                    <select
                      value={selectedReservationDate}
                      onChange={(event) => setSelectedReservationDate(event.target.value)}
                    >
                      <option value="all">Todos los días</option>
                      {upcomingDates.map((dateKey) => (
                        <option value={dateKey} key={dateKey}>{formatDashboardDate(dateKey)}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <div className="dashboard-table-wrap">
                {dashboardLoading ? (
                  <p className="dashboard-empty">Cargando reservas...</p>
                ) : visibleUpcomingAppointments.length ? (
                  <table className="dashboard-table">
                    <thead>
                      <tr><th>Fecha</th><th>Hora</th><th>Cliente</th><th>Servicio</th><th>Precio</th></tr>
                    </thead>
                    <tbody>
                      {visibleUpcomingAppointments.map((appointment) => (
                        <tr key={`${appointment.uid}-${appointment.id}`}>
                          <td>{appointment.fecha || new Date(appointment.startsAt).toLocaleDateString('es-CL')}</td>
                          <td>{appointment.hora}</td>
                          <td>
                            <strong>{appointment.nombre || 'Cliente'}</strong>
                            <small>{appointment.email || ''}</small>
                            {appointment.telefono ? (
                              <a className="dashboard-phone" href={`tel:${phoneLink(appointment.telefono)}`}>
                                {appointment.telefono}
                              </a>
                            ) : <small>Teléfono no disponible</small>}
                          </td>
                          <td>{appointment.servicio || '—'}</td>
                          <td>{appointment.precio || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : upcomingAppointments.length ? (
                  <p className="dashboard-empty">No hay reservas confirmadas para el día seleccionado.</p>
                ) : (
                  <p className="dashboard-empty">No hay reservas próximas confirmadas.</p>
                )}
              </div>
            </section>

            <section className="section-card dashboard-card">
              <div className="section-header">
                <h2><i className="ti ti-sparkles" /> Servicios más solicitados</h2>
              </div>
              <div className="dashboard-service-list">
                {dashboardLoading ? (
                  <p className="dashboard-empty">Calculando servicios...</p>
                ) : dashboard?.popularServices.length ? (
                  dashboard.popularServices.slice(0, 5).map((service) => (
                    <div className="dashboard-service" key={service.name}>
                      <span>{service.name}</span>
                      <strong>{service.count}</strong>
                    </div>
                  ))
                ) : (
                  <p className="dashboard-empty">Aún no hay citas confirmadas este mes.</p>
                )}
              </div>
            </section>
          </div>
        </section>

        <section className="section-card">
          <div className="section-header"><h2><i className="ti ti-text-size" /> Textos de la página</h2></div>
          <div className="section-body">
            <div className="text-field">
              <label htmlFor="txt-titulo">Título principal</label>
              <input id="txt-titulo" value={config.textos.titulo} onChange={(event) => updateText('titulo', event.target.value)} placeholder="El cuidado que tus uñas merecen" />
            </div>
            <div className="text-field">
              <label htmlFor="txt-descripcion">Descripción</label>
              <textarea id="txt-descripcion" value={config.textos.descripcion} onChange={(event) => updateText('descripcion', event.target.value)} placeholder="Elige tu servicio y agenda tu hora en minutos..." />
            </div>
            <div className="text-field">
              <label htmlFor="txt-eyebrow">Eyebrow (texto pequeño arriba del título)</label>
              <input id="txt-eyebrow" value={config.textos.eyebrow} onChange={(event) => updateText('eyebrow', event.target.value)} placeholder="Nail Studio · Santiago" />
            </div>
          </div>
        </section>

        <section className="section-card">
          <div className="section-header">
            <h2><i className="ti ti-sparkles" /> Servicios y precios</h2>
            <button className="btn btn-sm" onClick={addService} type="button"><i className="ti ti-plus" /> Agregar</button>
          </div>
          <div className="section-body">
            <div className="service-labels">
              <span>NOMBRE</span><span>DESCRIPCIÓN</span><span>PRECIO</span><span>DURACIÓN</span><span />
            </div>
            {config.servicios.map((service, index) => (
              <div className="service-row" key={`service-${index}`}>
                <input aria-label="Nombre del servicio" value={service.nombre} onChange={(event) => updateService(index, 'nombre', event.target.value)} placeholder="Nombre del servicio" />
                <input aria-label="Descripción" value={service.descripcion || ''} onChange={(event) => updateService(index, 'descripcion', event.target.value)} placeholder="Descripción corta" />
                <input aria-label="Precio" value={service.precio} onChange={(event) => updateService(index, 'precio', event.target.value)} placeholder="$0.000" />
                <input aria-label="Duración" value={service.duracion} onChange={(event) => updateService(index, 'duracion', event.target.value)} placeholder="60 min" />
                <button className="remove-btn" onClick={() => removeService(index)} type="button" aria-label={`Eliminar ${service.nombre || 'servicio'}`}>
                  <i className="ti ti-trash" />
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="section-card">
          <div className="section-header"><h2><i className="ti ti-calendar" /> Días disponibles</h2></div>
          <div className="section-body">
            <p className="availability-help">Selecciona los días en que aceptas reservas.</p>
            <div className="days-grid">
              {WEEKDAYS.map((day) => {
                const isSelected = config.diasDisponibles.includes(day.value);
                return (
                  <label className="day-option" key={day.value}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={isSelected && config.diasDisponibles.length === 1}
                      onChange={() => toggleAvailableDay(day.value)}
                    />
                    {day.label}
                  </label>
                );
              })}
            </div>
          </div>
        </section>

        <section className="section-card">
          <div className="section-header"><h2><i className="ti ti-clock" /> Horarios disponibles</h2></div>
          <div className="section-body">
            <div className="horarios-grid">
              {config.horarios.slice().sort().map((time) => (
                <div className="hora-chip" key={time}>
                  <span>{time}</span>
                  <button onClick={() => removeTime(time)} type="button" aria-label={`Eliminar horario ${time}`}>×</button>
                </div>
              ))}
            </div>
            <form className="add-hora" onSubmit={(event) => { event.preventDefault(); addTime(); }}>
              <input type="time" value={newTime} onChange={(event) => setNewTime(event.target.value)} aria-label="Nueva hora" />
              <button className="btn btn-sm" type="submit"><i className="ti ti-plus" /> Agregar hora</button>
            </form>
          </div>
        </section>
      </main>

      <div className="save-bar">
        <p>Los cambios se aplican automáticamente en la página</p>
        <div className="save-actions">
          <span className="save-status" role="status">{saveStatus}</span>
          <button className="btn btn-sm" onClick={save} type="button"><i className="ti ti-device-floppy" /> Guardar cambios</button>
        </div>
      </div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
