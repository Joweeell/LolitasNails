import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAdminDashboard } from '../src/utils/adminDashboard.js';

function dateKey(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function appointmentAt(date, overrides = {}) {
  return {
    dateKey: dateKey(date),
    hora: `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`,
    startsAt: date.getTime(),
    status: 'confirmed',
    servicio: 'Manicura clásica',
    precio: '$8.990',
    ...overrides,
  };
}

test('builds today, monthly income, service popularity, and customer metrics', () => {
  const now = new Date(2026, 11, 17, 9);
  const reservations = {
    customerOne: {
      first: appointmentAt(new Date(2026, 11, 17, 11)),
      second: appointmentAt(new Date(2026, 11, 20, 10), {
        servicio: 'Semipermanente',
        precio: '$14.990',
      }),
    },
    customerTwo: {
      cancelled: appointmentAt(new Date(2026, 11, 18, 11), { status: 'cancelled' }),
    },
    customerPast: {
      reservation: appointmentAt(new Date(2026, 10, 30, 11)),
    },
  };

  const dashboard = buildAdminDashboard(reservations, now);

  assert.equal(dashboard.todayCount, 1);
  assert.equal(dashboard.monthlyIncome, 23980);
  assert.equal(dashboard.customerCount, 1);
  assert.deepEqual(dashboard.popularServices, [
    { name: 'Manicura clásica', count: 1 },
    { name: 'Semipermanente', count: 1 },
  ]);
  assert.equal(dashboard.upcomingAppointments.length, 2);
  assert.equal(dashboard.upcomingAppointments[0].hora, '11:00');
});

test('returns empty metrics when there are no reservations', () => {
  assert.deepEqual(buildAdminDashboard(null, new Date(2026, 11, 17, 9)), {
    todayCount: 0,
    monthlyIncome: 0,
    customerCount: 0,
    popularServices: [],
    upcomingAppointments: [],
  });
});

test('keeps all upcoming reservations available to the day filter', () => {
  const now = new Date(2026, 11, 17, 9);
  const reservations = {};
  for (let index = 0; index < 10; index += 1) {
    reservations[`booking-${index}`] = appointmentAt(new Date(2026, 11, 18, 9 + index));
  }

  const dashboard = buildAdminDashboard({ customer: reservations }, now);

  assert.equal(dashboard.upcomingAppointments.length, 10);
});

test('counts duplicate Firebase UIDs as one customer when their email matches', () => {
  const now = new Date(2026, 11, 17, 9);
  const reservations = {
    firstUid: {
      first: appointmentAt(new Date(2026, 11, 18, 12), {
        email: 'oswelandrade@outlook.es',
        telefono: '+56948941658',
      }),
    },
    duplicateUid: {
      second: appointmentAt(new Date(2026, 11, 19, 12), {
        email: '  OSWELANDRADE@OUTLOOK.ES ',
        telefono: '948941658',
      }),
    },
    otherUid: {
      third: appointmentAt(new Date(2026, 11, 20, 12), {
        email: 'otra.persona@example.com',
      }),
    },
  };

  assert.equal(buildAdminDashboard(reservations, now).customerCount, 2);
});

test('uses the normalized phone number when a reservation has no email', () => {
  const now = new Date(2026, 11, 17, 9);
  const reservations = {
    firstUid: {
      first: appointmentAt(new Date(2026, 11, 18, 12), { telefono: '+56 9 4894 1658' }),
    },
    duplicateUid: {
      second: appointmentAt(new Date(2026, 11, 19, 12), { telefono: '9 4894 1658' }),
    },
  };

  assert.equal(buildAdminDashboard(reservations, now).customerCount, 1);
});
