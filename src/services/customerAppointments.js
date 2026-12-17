import { get, push, ref, remove, runTransaction, set, update } from 'firebase/database';
import { database } from './firebase.js';
import { canManageAppointment } from '../utils/appointmentPolicy.js';

export { canManageAppointment };

function formatDate(dateKey) {
  return new Date(`${dateKey}T00:00:00`).toLocaleDateString('es-CL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

function slotPath(dateKey, time) {
  return `availability/${dateKey}/${time}`;
}

function appointmentPath(uid, appointmentId) {
  return `reservations/${uid}/${appointmentId}`;
}

async function claimSlot(user, dateKey, time, appointmentId) {
  const result = await runTransaction(
    ref(database, slotPath(dateKey, time)),
    (current) => current === null
      ? { uid: user.uid, appointmentId }
      : undefined,
    { applyLocally: false },
  );

  if (!result.committed) {
    throw new Error('Ese horario acaba de ser reservado. Elige otro horario.');
  }
}

async function releaseSlot(user, dateKey, time, appointmentId) {
  await runTransaction(
    ref(database, slotPath(dateKey, time)),
    (current) => current?.uid === user.uid && current?.appointmentId === appointmentId
      ? null
      : current,
    { applyLocally: false },
  );
}

export async function getAvailableTimes(dateKey, schedule) {
  const snapshot = await get(ref(database, `availability/${dateKey}`));
  const occupiedTimes = new Set(Object.keys(snapshot.val() || {}));
  return schedule.slice().sort().map((time) => ({
    hora: time,
    reservada: occupiedTimes.has(time),
  }));
}

export async function createCustomerAppointment(user, appointment) {
  const appointmentRef = push(ref(database, `reservations/${user.uid}`));
  const appointmentId = appointmentRef.key;
  if (!appointmentId) throw new Error('No se pudo generar el identificador de la reserva.');

  const startsAt = new Date(`${appointment.dateKey}T${appointment.hora}:00`).getTime();
  const savedAppointment = {
    ...appointment,
    email: user.email,
    status: 'pending',
    startsAt,
    modifiableUntil: startsAt - 24 * 60 * 60 * 1000,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  let slotClaimed = false;
  try {
    await set(appointmentRef, savedAppointment);
    await claimSlot(user, appointment.dateKey, appointment.hora, appointmentId);
    slotClaimed = true;
    await update(appointmentRef, { status: 'confirmed', updatedAt: Date.now() });
  } catch (error) {
    if (slotClaimed) {
      try {
        await releaseSlot(user, appointment.dateKey, appointment.hora, appointmentId);
      } catch (cleanupError) {
        console.error('No se pudo liberar el horario de la reserva incompleta:', cleanupError);
      }
    }
    try {
      await remove(appointmentRef);
    } catch (cleanupError) {
      console.error('No se pudo eliminar la reserva incompleta:', cleanupError);
    }
    throw error;
  }

  return { id: appointmentId, ...savedAppointment, status: 'confirmed' };
}

export async function getCustomerAppointments(user) {
  const snapshot = await get(ref(database, `reservations/${user.uid}`));
  const appointments = snapshot.val() || {};
  return Object.entries(appointments)
    .map(([id, appointment]) => ({ id, ...appointment }))
    .sort((first, second) => second.createdAt - first.createdAt);
}

export async function cancelCustomerAppointment(user, appointment) {
  if (appointment.status !== 'confirmed') {
    throw new Error('Esta reserva ya no está activa.');
  }
  if (!canManageAppointment(appointment)) {
    throw new Error('Solo puedes cambiar o cancelar una reserva hasta 24 horas antes.');
  }

  await update(ref(database), {
    [`${appointmentPath(user.uid, appointment.id)}/status`]: 'cancelled',
    [`${appointmentPath(user.uid, appointment.id)}/cancelledAt`]: Date.now(),
    [slotPath(appointment.dateKey, appointment.hora)]: null,
  });
}

export async function rescheduleCustomerAppointment(user, appointment, dateKey, time) {
  if (appointment.status !== 'confirmed') {
    throw new Error('Esta reserva ya no está activa.');
  }
  if (!canManageAppointment(appointment)) {
    throw new Error('Solo puedes cambiar o cancelar una reserva hasta 24 horas antes.');
  }
  if (appointment.dateKey === dateKey && appointment.hora === time) return;

  const reservationRef = ref(database, appointmentPath(user.uid, appointment.id));
  const changeRequest = {
    status: 'rescheduling',
    requestedDateKey: dateKey,
    requestedHora: time,
    requestedAt: Date.now(),
  };

  let changeStarted = false;
  let slotClaimed = false;
  try {
    await update(reservationRef, changeRequest);
    changeStarted = true;
    await claimSlot(user, dateKey, time, appointment.id);
    slotClaimed = true;
    await update(ref(database), {
      [`${appointmentPath(user.uid, appointment.id)}/dateKey`]: dateKey,
      [`${appointmentPath(user.uid, appointment.id)}/fecha`]: formatDate(dateKey),
      [`${appointmentPath(user.uid, appointment.id)}/hora`]: time,
      [`${appointmentPath(user.uid, appointment.id)}/startsAt`]: new Date(`${dateKey}T${time}:00`).getTime(),
      [`${appointmentPath(user.uid, appointment.id)}/modifiableUntil`]: new Date(`${dateKey}T${time}:00`).getTime() - 24 * 60 * 60 * 1000,
      [`${appointmentPath(user.uid, appointment.id)}/updatedAt`]: Date.now(),
      [`${appointmentPath(user.uid, appointment.id)}/status`]: 'confirmed',
      [`${appointmentPath(user.uid, appointment.id)}/requestedDateKey`]: null,
      [`${appointmentPath(user.uid, appointment.id)}/requestedHora`]: null,
      [`${appointmentPath(user.uid, appointment.id)}/requestedAt`]: null,
      [slotPath(appointment.dateKey, appointment.hora)]: null,
    });
  } catch (error) {
    if (slotClaimed) {
      try {
        await releaseSlot(user, dateKey, time, appointment.id);
      } catch (cleanupError) {
        console.error('No se pudo liberar el horario del cambio incompleto:', cleanupError);
      }
    }
    if (changeStarted) {
      try {
        await update(reservationRef, {
          status: 'confirmed',
          requestedDateKey: null,
          requestedHora: null,
          requestedAt: null,
        });
      } catch (cleanupError) {
        console.error('No se pudo restaurar la reserva después del error:', cleanupError);
      }
    }
    throw error;
  }
}
