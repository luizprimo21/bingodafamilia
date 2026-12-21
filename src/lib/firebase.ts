import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseConfigured = Boolean(config.apiKey && config.projectId);

const app = firebaseConfigured ? initializeApp(config) : null;
export const auth = app ? getAuth(app) : null!;
export const db = app ? getFirestore(app) : null!;

/** Login anônimo: cada aparelho ganha uma identidade que o Firebase guarda no próprio navegador. */
export function ensureUser(): Promise<User> {
  return new Promise((resolve, reject) => {
    const off = onAuthStateChanged(
      auth,
      (user) => {
        if (user) {
          off();
          resolve(user);
        } else {
          signInAnonymously(auth).catch((e) => {
            off();
            reject(e);
          });
        }
      },
      reject,
    );
  });
}
