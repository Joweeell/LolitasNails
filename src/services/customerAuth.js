import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { get, ref, set } from 'firebase/database';
import { auth, database } from './firebase.js';
import { formatChileanPhone } from '../utils/phone.js';

export async function registerCustomer({ nombre, telefono, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const credential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
  await updateProfile(credential.user, { displayName: nombre.trim() });
  await set(ref(database, `profiles/${credential.user.uid}`), {
    nombre: nombre.trim(),
    telefono: formatChileanPhone(telefono),
    email: normalizedEmail,
    updatedAt: Date.now(),
  });
  return credential.user;
}

export async function loginCustomer(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  return credential.user;
}

export async function sendCustomerPasswordReset(email) {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export async function logoutCustomer() {
  await signOut(auth);
}

export async function fetchCustomerProfile(uid) {
  const snapshot = await get(ref(database, `profiles/${uid}`));
  return snapshot.exists() ? snapshot.val() : null;
}

export async function saveCustomerProfile(user, { nombre, telefono }) {
  const profile = {
    nombre: nombre.trim(),
    telefono: formatChileanPhone(telefono),
    email: user.email,
    updatedAt: Date.now(),
  };
  await set(ref(database, `profiles/${user.uid}`), profile);
  await updateProfile(user, { displayName: profile.nombre });
  return profile;
}
