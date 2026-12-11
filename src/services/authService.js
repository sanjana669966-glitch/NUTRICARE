import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInAnonymously,
  signOut,
} from 'firebase/auth';
import { auth, firebaseReady } from './firebase';
import { readLocal, writeLocal, DEMO_USER_KEY, DEMO_PROFILES_KEY } from './localStore';

/**
 * Demo mode keeps a lightweight identifier only. Passwords are never stored.
 * When Firebase is configured, all authentication is delegated to Firebase Auth.
 */
function makeDemoUser(email = 'demo@nutricare.local') {
  return { uid: 'demo-user', email, isAnonymous: true, displayName: 'Demo User' };
}

export function getLocalUser() {
  return readLocal(DEMO_USER_KEY, null);
}

export function getCurrentUser() {
  return firebaseReady ? auth.currentUser : getLocalUser();
}

export function subscribeToAuth(callback) {
  if (firebaseReady) {
    return onAuthStateChanged(auth, callback);
  }
  const notify = () => callback(getLocalUser());
  window.addEventListener('storage', notify);
  notify();
  return () => window.removeEventListener('storage', notify);
}

export async function signUp(email, password) {
  if (!firebaseReady) {
    const profiles = readLocal(DEMO_PROFILES_KEY, []);
    if (profiles.some((profile) => profile.email === email.toLowerCase())) {
      throw new Error('DEMO_EMAIL_EXISTS');
    }
    // Intentionally no password is written to storage.
    profiles.push({ email: email.toLowerCase(), createdAt: new Date().toISOString() });
    writeLocal(DEMO_PROFILES_KEY, profiles);
    const user = makeDemoUser(email);
    writeLocal(DEMO_USER_KEY, user);
    return user;
  }
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  return credential.user;
}

export async function signIn(email, password) {
  if (!firebaseReady) {
    const normalized = email.trim().toLowerCase();
    const profiles = readLocal(DEMO_PROFILES_KEY, []);
    const known = profiles.some((profile) => profile.email === normalized);
    if (!known && normalized !== 'demo@nutricare.local') {
      throw new Error('DEMO_USER_NOT_FOUND');
    }
    const user = makeDemoUser(normalized);
    writeLocal(DEMO_USER_KEY, user);
    return user;
  }
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

export async function signInForProfile() {
  if (firebaseReady) {
    const credential = await signInAnonymously(auth);
    return credential.user;
  }
  return signInAsDemo();
}

export function signInAsDemo() {
  const user = makeDemoUser();
  writeLocal(DEMO_USER_KEY, user);
  return user;
}

export async function signOutUser() {
  if (firebaseReady) {
    await signOut(auth);
    return;
  }
  writeLocal(DEMO_USER_KEY, null);
}
