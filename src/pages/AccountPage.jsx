import { getIdTokenResult } from 'firebase/auth';
import { useEffect, useState } from 'react';
import AlertModal from '../components/AlertModal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { DEFAULT_CONFIG } from '../data/defaultConfig.js';
import { fetchSiteConfig } from '../services/firebase.js';
import {
  cancelCustomerAppointment,
  getAvailableTimes,
  getCustomerAppointments,
  rescheduleCustomerAppointment,
} from '../services/customerAppointments.js';
import { canManageAppointment } from '../utils/appointmentPolicy.js';
import { isAvailableDate } from '../utils/availabilityDays.js';
import { formatChileanPhone, getChileanLocalNumber } from '../utils/phone.js';
import {
  loginCustomer,
  logoutCustomer,
  registerCustomer,
  saveCustomerProfile,
  sendCustomerPasswordReset,
} from '../services/customerAuth.js';

const FORMSPREE_URL = 'https://formspree.io/f/xaqzlbvn';

async function notifyOwner(subject, details, email) {
  const response = await fetch(FORMSPREE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ ...details, email, _subject: subject }),
  });
  if (!response.ok) throw new Error(`Formspree respondió ${response.status}`);
}

function localDateKey() {
  const date = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function displayDate(dateKey) {
  return new Date(`${dateKey}T00:00:00`).toLocaleDateString('es-CL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function PasswordField({ label, autoComplete, value, onChange, minLength, required = true }) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <label>
      {label}
      <span className="password-input-wrap">
        <input
          type={isVisible ? 'text' : 'password'}
          autoComplete={autoComplete}
          minLength={minLength}
          value={value}
          onChange={onChange}
          required={required}
        />
        <button
          className="password-visibility-button"
          type="button"
          onClick={() => setIsVisible((current) => !current)}
          aria-label={isVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={isVisible}
          title={isVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        >
          <i className={`ti ${isVisible ? 'ti-eye-off' : 'ti-eye'}`} aria-hidden="true" />
        </button>
      </span>
    </label>
  );
}

function authErrorMessage(error) {
  const messages = {
    'auth/email-already-in-use': 'Ya existe una cuenta con ese correo.',
    'auth/invalid-credential': 'El correo o la contraseña no son correctos.',
    'auth/invalid-email': 'Ingresa un correo válido.',
    'auth/weak-password': 'La contraseña debe tener al menos 8 caracteres.',
    'auth/network-request-failed': 'No se pudo conectar con Firebase. Inténtalo nuevamente.',
  };
  return messages[error.code] || error.message || 'No se pudo completar la solicitud.';
}

function AppointmentCard({ appointment, user, schedule, openDays, onChanged }) {
  const [isRescheduling, setIsRescheduling] = useState(false);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [availableTimes, setAvailableTimes] = useState([]);
  const [loadingTimes, setLoadingTimes] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showCancelConfirmation, setShowCancelConfirmation] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!isRescheduling || !newDate || !isAvailableDate(newDate, openDays)) {
      setAvailableTimes([]);
      return undefined;
    }

    let active = true;
    setLoadingTimes(true);
    setError('');
    getAvailableTimes(newDate, schedule)
      .then((times) => {
        if (active) setAvailableTimes(times);
      })
      .catch((requestError) => {
        console.error('No se pudieron consultar los horarios:', requestError);
        if (active) setError('No se pudo consultar la disponibilidad. Inténtalo de nuevo.');
      })
      .finally(() => {
        if (active) setLoadingTimes(false);
      });

    return () => {
      active = false;
    };
  }, [isRescheduling, newDate, schedule, openDays]);

  async function cancel() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await cancelCustomerAppointment(user, appointment);
      setShowCancelConfirmation(false);
      try {
        await notifyOwner('Reserva cancelada — LolitasNails', {
          nombre: appointment.nombre,
          servicio: appointment.servicio,
          fecha: appointment.fecha,
          hora: appointment.hora,
          estado: 'Cancelada por el cliente',
        }, user.email);
      } catch (notificationError) {
        console.error('La reserva se canceló, pero no se pudo avisar al estudio:', notificationError);
        setNotice('La cita se canceló, pero no se pudo enviar el aviso al estudio.');
      }
      await onChanged();
    } catch (requestError) {
      setShowCancelConfirmation(false);
      console.error('No se pudo cancelar la reserva:', requestError);
      setError(requestError.message || 'No se pudo cancelar la reserva.');
    } finally {
      setBusy(false);
    }
  }

  async function reschedule(event) {
    event.preventDefault();
    if (!newDate || !newTime) {
      setError('Selecciona una fecha y una hora disponibles.');
      return;
    }
    if (!isAvailableDate(newDate, openDays)) {
      setError('El estudio no atiende ese día. Elige otra fecha.');
      return;
    }

    setBusy(true);
    setError('');
    setNotice('');
    try {
      await rescheduleCustomerAppointment(user, appointment, newDate, newTime);
      try {
        await notifyOwner('Reserva modificada — LolitasNails', {
          nombre: appointment.nombre,
          servicio: appointment.servicio,
          fecha_anterior: appointment.fecha,
          hora_anterior: appointment.hora,
          fecha_nueva: displayDate(newDate),
          hora_nueva: newTime,
          estado: 'Modificada por el cliente',
        }, user.email);
      } catch (notificationError) {
        console.error('La reserva se modificó, pero no se pudo avisar al estudio:', notificationError);
        setNotice('La cita se modificó, pero no se pudo enviar el aviso al estudio.');
      }
      setIsRescheduling(false);
      setNewDate('');
      setNewTime('');
      await onChanged();
    } catch (requestError) {
      console.error('No se pudo cambiar la reserva:', requestError);
      setError(requestError.message || 'No se pudo cambiar la reserva.');
    } finally {
      setBusy(false);
    }
  }

  const canEdit = appointment.status === 'confirmed' && canManageAppointment(appointment);

  return (
    <article className="appointment-card">
      <div className="appointment-heading">
        <div>
          <h3>{appointment.servicio}</h3>
          <p>{displayDate(appointment.dateKey)} · {appointment.hora}</p>
        </div>
        <span className={`appointment-status ${appointment.status}`}>
          {{
            pending: 'Pendiente',
            rescheduling: 'Actualizando',
            cancelled: 'Cancelada',
            confirmed: 'Confirmada',
          }[appointment.status] || 'Estado desconocido'}
        </span>
      </div>
      <p className="appointment-price">{appointment.precio}</p>
      {appointment.nota && appointment.nota !== '—' && (
        <p className="appointment-note">Nota: {appointment.nota}</p>
      )}

      {canEdit ? (
        <div className="appointment-actions">
          <button
            className="account-button account-button-secondary"
            type="button"
            disabled={busy}
            onClick={() => { setIsRescheduling((current) => !current); setError(''); }}
          >
            {isRescheduling ? 'Cerrar' : 'Cambiar fecha u hora'}
          </button>
          <button
            className="account-button account-button-danger"
            type="button"
            disabled={busy}
            onClick={() => setShowCancelConfirmation(true)}
          >
            Cancelar reserva
          </button>
        </div>
      ) : appointment.status === 'confirmed' ? (
        <p className="account-help">Los cambios y cancelaciones se permiten hasta 24 horas antes.</p>
      ) : null}

      {isRescheduling && canEdit && (
        <form className="reschedule-form" onSubmit={reschedule}>
          <label>
            Nueva fecha
            <input
              type="date"
              min={localDateKey()}
              value={newDate}
              onChange={(event) => { setNewDate(event.target.value); setNewTime(''); setError(''); }}
              required
            />
          </label>
          <label>
            Hora disponible
            <select
              value={newTime}
              onChange={(event) => setNewTime(event.target.value)}
              disabled={!newDate || !isAvailableDate(newDate, openDays) || loadingTimes}
              required
            >
              <option value="">{loadingTimes ? 'Consultando...' : 'Elige una hora'}</option>
              {availableTimes.map((slot) => (
                <option key={slot.hora} value={slot.hora} disabled={slot.reservada}>
                  {slot.hora} — {slot.reservada ? 'Ocupada' : 'Disponible'}
                </option>
              ))}
            </select>
          </label>
          <button
            className="account-button"
            type="submit"
            disabled={busy || loadingTimes || !newTime || !isAvailableDate(newDate, openDays)}
          >
            {busy ? 'Guardando...' : 'Confirmar cambio'}
          </button>
          {newDate && !isAvailableDate(newDate, openDays) && (
            <p className="account-error" role="alert">El estudio no atiende ese día. Elige otra fecha.</p>
          )}
        </form>
      )}
      {error && <p className="account-error" role="alert">{error}</p>}
      {notice && <p className="account-success" role="status">{notice}</p>}
      <AlertModal
        message={showCancelConfirmation
          ? `¿Seguro que quieres cancelar ${appointment.servicio} para el ${displayDate(appointment.dateKey)} a las ${appointment.hora}? Esta acción no se puede deshacer.`
          : ''}
        onClose={() => setShowCancelConfirmation(false)}
        onConfirm={cancel}
        cancelLabel="Mantener reserva"
        confirmLabel="Sí, cancelar"
        busy={busy}
        busyLabel="Cancelando..."
      />
    </article>
  );
}

export default function AccountPage() {
  const { user, profile, authLoading, profileLoading, profileError, setProfile } = useAuth();
  const [mode, setMode] = useState('login');
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [registration, setRegistration] = useState({
    nombre: '',
    telefono: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [profileForm, setProfileForm] = useState({ nombre: '', telefono: '' });
  const [appointments, setAppointments] = useState([]);
  const [schedule, setSchedule] = useState(DEFAULT_CONFIG.horarios);
  const [openDays, setOpenDays] = useState(DEFAULT_CONFIG.diasDisponibles);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    document.documentElement.dataset.theme = window.localStorage.getItem('lolitas-theme') === 'dark'
      ? 'dark'
      : 'light';
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    getIdTokenResult(user, true)
      .then((token) => {
        if (active && token.claims.admin === true) {
          window.location.replace('/admin.html');
        }
      })
      .catch((requestError) => {
        console.error('No se pudo verificar el permiso administrativo:', requestError);
      });

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user) {
      setAppointments([]);
      return undefined;
    }

    let active = true;
    setAppointmentsLoading(true);
    Promise.all([
      getCustomerAppointments(user),
      fetchSiteConfig().catch((configError) => {
        console.error('No se pudo cargar la configuración del sitio:', configError);
        return null;
      }),
    ])
      .then(([customerAppointments, config]) => {
        if (!active) return;
        setAppointments(customerAppointments);
        if (config?.horarios?.length) setSchedule(config.horarios);
        if (Array.isArray(config?.diasDisponibles)) setOpenDays(config.diasDisponibles);
      })
      .catch((requestError) => {
        console.error('No se pudieron cargar las reservas del cliente:', requestError);
        if (active) setError('No se pudieron cargar tus reservas desde Firebase.');
      })
      .finally(() => {
        if (active) setAppointmentsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setProfileForm({
      nombre: profile?.nombre || user.displayName || '',
      telefono: getChileanLocalNumber(profile?.telefono),
    });
  }, [profile, user]);

  async function refreshAppointments() {
    const updatedAppointments = await getCustomerAppointments(user);
    setAppointments(updatedAppointments);
  }

  async function submitLogin(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const signedInUser = await loginCustomer(credentials.email, credentials.password);
      try {
        const token = await getIdTokenResult(signedInUser, true);
        window.location.replace(token.claims.admin === true ? '/admin.html' : '/');
      } catch (verificationError) {
        console.error('No se pudo determinar el destino después del inicio de sesión:', verificationError);
        setError('Iniciaste sesión, pero no se pudo verificar el acceso. Recarga la página.');
      }
    } catch (requestError) {
      setError(authErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    const email = credentials.email.trim();
    setError('');
    setNotice('');

    if (!email) {
      setError('Ingresa tu correo electrónico para solicitar el restablecimiento.');
      return;
    }

    setResetBusy(true);
    try {
      await sendCustomerPasswordReset(email);
      setNotice('Si existe una cuenta con ese correo, recibirás instrucciones para restablecer tu contraseña.');
    } catch (requestError) {
      console.error('No se pudo enviar el correo para restablecer la contraseña:', requestError);
      if (requestError.code === 'auth/user-not-found') {
        setNotice('Si existe una cuenta con ese correo, recibirás instrucciones para restablecer tu contraseña.');
      } else if (requestError.code === 'auth/invalid-email') {
        setError('Ingresa un correo electrónico válido.');
      } else if (requestError.code === 'auth/too-many-requests') {
        setError('Se hicieron demasiadas solicitudes. Espera un momento e inténtalo de nuevo.');
      } else if (requestError.code === 'auth/network-request-failed') {
        setError('No se pudo conectar con Firebase. Inténtalo nuevamente.');
      } else {
        setError('No se pudo enviar el correo. Inténtalo nuevamente más tarde.');
      }
    } finally {
      setResetBusy(false);
    }
  }

  async function submitRegistration(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (registration.password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (registration.password !== registration.confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setBusy(true);
    try {
      const customer = await registerCustomer(registration);
      setProfile({
        nombre: registration.nombre.trim(),
        telefono: formatChileanPhone(registration.telefono),
        email: customer.email,
      });
    } catch (requestError) {
      console.error('No se pudo crear la cuenta:', requestError);
      setError(authErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function updateProfile(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const savedProfile = await saveCustomerProfile(user, profileForm);
      setProfile(savedProfile);
      setNotice('Tus datos se actualizaron.');
    } catch (requestError) {
      console.error('No se pudo actualizar el perfil:', requestError);
      setError('No se pudo guardar tu perfil. Revisa la conexión con Firebase.');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    setError('');
    try {
      await logoutCustomer();
    } catch (requestError) {
      console.error('No se pudo cerrar la sesión:', requestError);
      setError('No se pudo cerrar la sesión. Inténtalo nuevamente.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="account-page">
      <header className="account-header">
        <a className="account-brand" href="/">LolitasNails</a>
        <a className="account-button account-back" href="/">Volver a la página</a>
      </header>

      <main className="account-container">
        {authLoading ? (
          <section className="account-card"><p>Comprobando sesión...</p></section>
        ) : user ? (
          <>
            <section className="account-card">
              <div className="account-title-row">
                <div>
                  <p className="account-eyebrow">Tu espacio personal</p>
                  <h1>Mi cuenta</h1>
                  <p className="account-email">{user.email}</p>
                </div>
                <button className="account-button account-button-secondary" type="button" onClick={logout} disabled={busy}>
                  Cerrar sesión
                </button>
              </div>
              {profileError && <p className="account-error" role="alert">{profileError}</p>}
              {profileLoading && <p className="account-help">Cargando tus datos...</p>}
              <form className="account-form profile-form" onSubmit={updateProfile}>
                <label>
                  Nombre completo
                  <input
                    value={profileForm.nombre}
                    onChange={(event) => setProfileForm((current) => ({ ...current, nombre: event.target.value }))}
                    autoComplete="name"
                    maxLength={100}
                    required
                  />
                </label>
                <label>
                  Teléfono
                  <div className="phone-input">
                    <span>+56</span>
                    <input
                      type="tel"
                      value={profileForm.telefono}
                      onChange={(event) => setProfileForm((current) => ({
                        ...current,
                        telefono: getChileanLocalNumber(event.target.value),
                      }))}
                      autoComplete="tel-national"
                      maxLength={15}
                      placeholder="9 1234 5678"
                      required
                    />
                  </div>
                </label>
                <button className="account-button" type="submit" disabled={busy || profileLoading}>
                  Guardar datos
                </button>
              </form>
              {error && <p className="account-error" role="alert">{error}</p>}
              {notice && <p className="account-success" role="status">{notice}</p>}
            </section>

            <section className="account-card">
              <div className="account-title-row">
                <div>
                  <p className="account-eyebrow">Tus citas</p>
                  <h2>Mis reservas</h2>
                </div>
                <a className="account-button account-button-secondary" href="/">Reservar una hora</a>
              </div>
              {appointmentsLoading ? (
                <p className="account-help">Cargando tus reservas...</p>
              ) : error && appointments.length === 0 ? null : appointments.length === 0 ? (
                <p className="account-help">Todavía no tienes reservas asociadas a esta cuenta.</p>
              ) : (
                <div className="appointments-list">
                  {appointments.map((appointment) => (
                    <AppointmentCard
                      key={appointment.id}
                      appointment={appointment}
                      user={user}
                      schedule={schedule}
                      openDays={openDays}
                      onChanged={refreshAppointments}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        ) : (
          <section className="account-card auth-card">
            <p className="account-eyebrow">LolitasNails</p>
            <h1>{mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}</h1>
            <p className="account-intro">
              {mode === 'login'
                ? 'Ingresa para reservar y administrar tus citas.'
                : 'Crea tu cuenta para gestionar tus reservas.'}
            </p>

            {error && <p className="account-error" role="alert">{error}</p>}
            {notice && <p className="account-success" role="status">{notice}</p>}

            {mode === 'login' ? (
              <form className="account-form" onSubmit={submitLogin}>
                <label>
                  Correo electrónico
                  <input
                    type="email"
                    autoComplete="email"
                    value={credentials.email}
                    onChange={(event) => setCredentials((current) => ({ ...current, email: event.target.value }))}
                    required
                  />
                </label>
                <PasswordField
                  label="Contraseña"
                  autoComplete="current-password"
                  value={credentials.password}
                  onChange={(event) => setCredentials((current) => ({ ...current, password: event.target.value }))}
                />
                <button
                  className="account-text-button password-reset-button"
                  type="button"
                  onClick={resetPassword}
                  disabled={busy || resetBusy}
                >
                  {resetBusy ? 'Enviando correo...' : '¿Olvidaste tu contraseña?'}
                </button>
                <button className="account-button" type="submit" disabled={busy || resetBusy}>
                  {busy ? 'Ingresando...' : 'Iniciar sesión'}
                </button>
              </form>
            ) : (
              <form className="account-form" onSubmit={submitRegistration}>
                <label>
                  Nombre completo
                  <input
                    autoComplete="name"
                    maxLength={100}
                    value={registration.nombre}
                    onChange={(event) => setRegistration((current) => ({ ...current, nombre: event.target.value }))}
                    required
                  />
                </label>
                <label>
                  Teléfono
                  <div className="phone-input">
                    <span>+56</span>
                    <input
                      type="tel"
                      autoComplete="tel-national"
                      maxLength={15}
                      placeholder="9 1234 5678"
                      value={registration.telefono}
                      onChange={(event) => setRegistration((current) => ({
                        ...current,
                        telefono: getChileanLocalNumber(event.target.value),
                      }))}
                      required
                    />
                  </div>
                </label>
                <label>
                  Correo electrónico
                  <input
                    type="email"
                    autoComplete="email"
                    value={registration.email}
                    onChange={(event) => setRegistration((current) => ({ ...current, email: event.target.value }))}
                    required
                  />
                </label>
                <PasswordField
                  label="Contraseña"
                  autoComplete="new-password"
                  minLength={8}
                  value={registration.password}
                  onChange={(event) => setRegistration((current) => ({ ...current, password: event.target.value }))}
                />
                <PasswordField
                  label="Confirmar contraseña"
                  autoComplete="new-password"
                  minLength={8}
                  value={registration.confirmPassword}
                  onChange={(event) => setRegistration((current) => ({ ...current, confirmPassword: event.target.value }))}
                />
                <button className="account-button" type="submit" disabled={busy}>
                  {busy ? 'Creando cuenta...' : 'Crear cuenta'}
                </button>
              </form>
            )}

            <p className="account-switch">
              {mode === 'login' ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?'}{' '}
              <button
                className="account-text-button"
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login');
                  setError('');
                  setNotice('');
                }}
              >
                {mode === 'login' ? 'Crear cuenta' : 'Iniciar sesión'}
              </button>
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
