import { get, ref } from 'firebase/database';
import { database } from './firebase.js';
import { buildAdminDashboard } from '../utils/adminDashboard.js';

export async function fetchAdminDashboard() {
  const snapshot = await get(ref(database, 'reservations'));
  return buildAdminDashboard(snapshot.val());
}
