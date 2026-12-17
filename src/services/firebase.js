import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase, get, ref, set } from 'firebase/database';

const firebaseConfig = {
  apiKey: 'AIzaSyDA0bX9iyxNVvh-zISWZeLisKuR0sTOHjM',
  authDomain: 'lolitasnails-77708.firebaseapp.com',
  databaseURL: 'https://lolitasnails-77708-default-rtdb.firebaseio.com',
  projectId: 'lolitasnails-77708',
  storageBucket: 'lolitasnails-77708.firebasestorage.app',
  messagingSenderId: '425917930677',
  appId: '1:425917930677:web:d7a4ddc8d5ded3a6b5b2fc',
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const database = getDatabase(app);

export const auth = getAuth(app);
export { database };

export async function fetchSiteConfig() {
  const snapshot = await get(ref(database, 'config'));
  return snapshot.exists() ? snapshot.val() : null;
}

export async function saveSiteConfig(config) {
  await set(ref(database, 'config'), config);
}
