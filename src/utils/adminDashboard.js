function getAppointmentStart(appointment) {
  if (Number.isFinite(appointment.startsAt)) return appointment.startsAt;
  if (!appointment.dateKey || !appointment.hora) return NaN;
  return new Date(`${appointment.dateKey}T${appointment.hora}:00`).getTime();
}

function getPriceAmount(price) {
  if (typeof price === 'number') return Number.isFinite(price) ? price : 0;
  const amount = Number(String(price || '').replace(/[^\d-]/g, ''));
  return Number.isFinite(amount) ? amount : 0;
}

function getCustomerKey(appointment) {
  const email = String(appointment.email || '').trim().toLowerCase();
  if (email) return `email:${email}`;

  const phone = String(appointment.telefono || '').replace(/\D/g, '');
  const localPhone = phone.startsWith('56') && phone.length > 9 ? phone.slice(2) : phone;
  return localPhone ? `phone:${localPhone}` : `uid:${appointment.uid}`;
}

export function buildAdminDashboard(reservationsByCustomer, now = new Date()) {
  const appointments = Object.entries(reservationsByCustomer || {}).flatMap(([uid, records]) =>
    Object.entries(records || {})
      .filter(([, appointment]) => appointment && typeof appointment === 'object')
      .map(([id, appointment]) => ({
        ...appointment,
        id,
        uid,
        startsAt: getAppointmentStart(appointment),
      })),
  );
  const confirmedAppointments = appointments.filter(
    (appointment) => appointment.status === 'confirmed' && Number.isFinite(appointment.startsAt),
  );
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const tomorrowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
  const thisMonthAppointments = confirmedAppointments.filter(
    (appointment) => appointment.startsAt >= monthStart && appointment.startsAt < nextMonthStart,
  );
  const serviceCounts = new Map();

  for (const appointment of thisMonthAppointments) {
    const serviceName = appointment.servicio || 'Servicio sin nombre';
    serviceCounts.set(serviceName, (serviceCounts.get(serviceName) || 0) + 1);
  }

  const popularServices = [...serviceCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((first, second) => second.count - first.count || first.name.localeCompare(second.name, 'es'));
  const upcomingAppointments = confirmedAppointments
    .filter((appointment) => appointment.startsAt >= now.getTime())
    .sort((first, second) => first.startsAt - second.startsAt);

  return {
    todayCount: confirmedAppointments.filter(
      (appointment) => appointment.startsAt >= todayStart && appointment.startsAt < tomorrowStart,
    ).length,
    monthlyIncome: thisMonthAppointments.reduce(
      (total, appointment) => total + getPriceAmount(appointment.precio),
      0,
    ),
    customerCount: new Set(upcomingAppointments.map(getCustomerKey)).size,
    popularServices,
    upcomingAppointments,
  };
}
