const CHANGE_CUTOFF_MS = 24 * 60 * 60 * 1000;

export function canManageAppointment(appointment) {
  const startsAt = appointment.startsAt
    || new Date(`${appointment.dateKey}T${appointment.hora}:00`).getTime();
  return Number.isFinite(startsAt) && startsAt - Date.now() >= CHANGE_CUTOFF_MS;
}
