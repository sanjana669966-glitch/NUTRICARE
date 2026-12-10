import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Storage is intentionally NOT required: scans are processed locally and only metadata/results are saved.
export const isFirebaseConfigured = Boolean(
  config.apiKey && config.authDomain && config.projectId && config.appId,
);

let firebaseApp = null;
let auth = null;
let db = null;
let storage = null;
let initError = null;

if (isFirebaseConfigured) {
  try {
    firebaseApp = initializeApp(config);
    auth = getAuth(firebaseApp);
    db = getFirestore(firebaseApp);
    // Optional: only initialize Storage when a bucket is configured. The app does not require it.
    if (config.storageBucket) {
      try {
        storage = getStorage(firebaseApp);
      } catch (storageError) {
        storage = null;
        console.warn('[NUTRICARE] Firebase Storage unavailable; continuing without Storage.', storageError);
      }
    }
  } catch (error) {
    initError = error;
    console.error('[NUTRICARE] Firebase initialisation failed, using demo mode.', error);
  }
}

export const firebaseReady = isFirebaseConfigured && Boolean(firebaseApp) && !initError;
export { auth, db, storage };

