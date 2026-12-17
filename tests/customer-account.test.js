import assert from 'node:assert/strict';
import test from 'node:test';
import { canManageAppointment } from '../src/utils/appointmentPolicy.js';
import { formatChileanPhone, getChileanLocalNumber } from '../src/utils/phone.js';

function appointmentStartingIn(hours) {
  const startsAt = new Date(Date.now() + hours * 60 * 60 * 1000);
  const pad = (value) => String(value).padStart(2, '0');
  return {
    dateKey: `${startsAt.getFullYear()}-${pad(startsAt.getMonth() + 1)}-${pad(startsAt.getDate())}`,
    hora: `${pad(startsAt.getHours())}:${pad(startsAt.getMinutes())}`,
  };
}

test('allows appointment changes more than 24 hours before start', () => {
  assert.equal(canManageAppointment(appointmentStartingIn(25)), true);
});

test('blocks appointment changes less than 24 hours before start', () => {
  assert.equal(canManageAppointment(appointmentStartingIn(23)), false);
});

test('formats local or country-prefixed Chilean phone numbers without duplicating +56', () => {
  assert.equal(formatChileanPhone('9 1234 5678'), '+56912345678');
  assert.equal(formatChileanPhone('+56 9 1234 5678'), '+56912345678');
  assert.equal(getChileanLocalNumber('+56 9 1234 5678'), '912345678');
  assert.equal(getChileanLocalNumber('9 1234 5678'), '912345678');
});
