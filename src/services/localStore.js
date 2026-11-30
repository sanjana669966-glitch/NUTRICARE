export const DEMO_USER_KEY = 'nutricare.demo.user';
export const DEMO_PROFILES_KEY = 'nutricare.demo.profiles';
export const DEMO_PROFILE_KEY = 'nutricare.demo.profile';
export const DEMO_ASSESSMENTS_KEY = 'nutricare.demo.assessments';
export const DEMO_UPLOADS_KEY = 'nutricare.demo.uploads';
export const DEMO_LANGUAGE_KEY = 'nutricare.language';

export function readLocal(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (error) {
    console.warn('[NUTRICARE] Could not read local data:', error);
    return fallback;
  }
}

export function writeLocal(key, value) {
  try {
    if (value === null || value === undefined) {
      window.localStorage.removeItem(key);
      return true;
    }
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn('[NUTRICARE] Could not save local data:', error);
    return false;
  }
}
