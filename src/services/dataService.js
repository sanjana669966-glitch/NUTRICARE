import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, orderBy, query, serverTimestamp, setDoc, where, writeBatch } from 'firebase/firestore';
import { db, firebaseReady } from './firebase';
import { readLocal, writeLocal, DEMO_ASSESSMENTS_KEY, DEMO_PROFILE_KEY, DEMO_PROFILES_KEY, DEMO_UPLOADS_KEY } from './localStore';

const uidOf = (user) => (user && user.uid) || 'demo-user';
const isLocalUser = (user) => !user || user.isLocal || String(user.uid || '').startsWith('demo_');
const useCloud = (user) => firebaseReady && !isLocalUser(user);

export async function saveProfile(user, profile) {
  const clean = { ...profile, uid: uidOf(user), updatedAt: new Date().toISOString() };
  if (useCloud(user)) {
    await setDoc(doc(db, 'Users', uidOf(user)), clean, { merge: true });
  } else {
    writeLocal(DEMO_PROFILE_KEY, clean);
    const profiles = readLocal(DEMO_PROFILES_KEY, []);
    const email = (user && user.email) || 'demo@nutricare.local';
    const index = profiles.findIndex((item) => item.email === email);
    const entry = { email, profile: clean };
    if (index >= 0) profiles[index] = entry;
    else profiles.push(entry);
    writeLocal(DEMO_PROFILES_KEY, profiles);
  }
  return clean;
}

export async function loadProfile(user) {
  if (!user) return null;
  if (!useCloud(user)) return readLocal(DEMO_PROFILE_KEY, null);
  const snapshot = await getDoc(doc(db, 'Users', uidOf(user)));
  return snapshot.exists() ? snapshot.data() : null;
}

export async function loadDemoProfileByEmail(email) {
  if (!email) return null;
  const profiles = readLocal(DEMO_PROFILES_KEY, []);
  const found = profiles.find((item) => item.email === email.toLowerCase());
  return found ? found.profile : null;
}

function buildAssessmentRecord(user, payload) {
  return {
    uid: uidOf(user),
    createdAt: new Date().toISOString(),
    profile: payload.profile,
    sectorId: payload.sectorId,
    answers: payload.answers,
    additionalSymptoms: payload.additionalSymptoms || '',
    foodPreferences: payload.foodPreferences || [],
    understanding: payload.understanding || null,
    dietPlan: payload.dietPlan || null,
    doctorGuidance: payload.doctorGuidance || null,
    urgentFlags: payload.urgentFlags || [],
  };
}

export async function saveAssessment(user, payload) {
  const record = buildAssessmentRecord(user, payload);
  if (!useCloud(user)) {
    const records = readLocal(DEMO_ASSESSMENTS_KEY, []);
    records.unshift({ ...record, id: `demo_${Date.now()}` });
    writeLocal(DEMO_ASSESSMENTS_KEY, records.slice(0, 60));
    return { ...record, id: `demo_${Date.now()}` };
  }

  const batch = writeBatch(db);
  const assessmentRef = doc(collection(db, 'HealthAssessments'));
  const responseRef = doc(collection(db, 'SymptomResponses'));
  const preferenceRef = doc(collection(db, 'DietPreferences'));
  const historyRef = doc(collection(db, 'HealthHistory'));

  batch.set(assessmentRef, { ...record, createdAt: serverTimestamp() });
  batch.set(responseRef, {
    uid: uidOf(user),
    assessmentId: assessmentRef.id,
    answers: record.answers,
    additionalSymptoms: record.additionalSymptoms,
    urgentFlags: record.urgentFlags,
    createdAt: serverTimestamp(),
  });
  batch.set(preferenceRef, {
    uid: uidOf(user),
    assessmentId: assessmentRef.id,
    preferences: record.foodPreferences,
    createdAt: serverTimestamp(),
  });
  batch.set(historyRef, {
    uid: uidOf(user),
    assessmentId: assessmentRef.id,
    sectorId: record.sectorId,
    createdAt: serverTimestamp(),
    preview: {
      name: record.profile?.fullName || '',
      answers: record.answers,
      additionalSymptoms: record.additionalSymptoms,
    },
  });
  await batch.commit();
  return { ...record, id: assessmentRef.id };
}

export async function listAssessments(user) {
  if (!user) return [];
  if (!useCloud(user)) return readLocal(DEMO_ASSESSMENTS_KEY, []);
  const q = query(
    collection(db, 'HealthAssessments'),
    where('uid', '==', uidOf(user)),
    orderBy('createdAt', 'desc'),
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...docSnap.data(),
    createdAt: toIso(docSnap.data().createdAt),
  }));
}

export async function deleteAssessment(user, id) {
  if (!useCloud(user)) {
    const records = readLocal(DEMO_ASSESSMENTS_KEY, []).filter((item) => item.id !== id);
    writeLocal(DEMO_ASSESSMENTS_KEY, records);
    return;
  }
  await deleteDoc(doc(db, 'HealthAssessments', id));
}

function sanitizeUpload(meta = {}) {
  const safe = { ...meta };
  // Never persist uploaded file binaries or large image data URLs in Firestore/local history.
  delete safe.previewUrl;
  delete safe.file;
  delete safe.imageDataUrl;
  delete safe.dataUrl;
  if (typeof safe.extractedText === 'string') safe.extractedText = safe.extractedText.slice(0, 20000);
  safe.path = safe.path || null;
  return safe;
}

export async function saveUpload(user, meta) {
  const cleanMeta = sanitizeUpload(meta);
  const record = { ...cleanMeta, uid: uidOf(user), createdAt: new Date().toISOString() };
  if (!useCloud(user)) {
    const uploads = readLocal(DEMO_UPLOADS_KEY, []);
    uploads.unshift({ ...record, id: `upload_${Date.now()}` });
    writeLocal(DEMO_UPLOADS_KEY, uploads.slice(0, 40));
    return { ...record, id: `upload_${Date.now()}` };
  }
  const ref = await addDoc(collection(db, 'ScannerUploads'), { ...record, createdAt: serverTimestamp() });
  await setDoc(doc(db, 'HealthHistory'), {
    uid: uidOf(user),
    uploadId: ref.id,
    type: 'scan',
    scannerType: cleanMeta.type,
    fileName: cleanMeta.fileName,
    createdAt: serverTimestamp(),
  });
  return { ...record, id: ref.id };
}

export async function listUploads(user) {
  if (!user) return [];
  if (!useCloud(user)) return readLocal(DEMO_UPLOADS_KEY, []);
  const q = query(
    collection(db, 'ScannerUploads'),
    where('uid', '==', uidOf(user)),
    orderBy('createdAt', 'desc'),
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...docSnap.data(),
    createdAt: toIso(docSnap.data().createdAt),
  }));
}

export async function deleteUpload(user, id) {
  if (!useCloud(user)) {
    const uploads = readLocal(DEMO_UPLOADS_KEY, []).filter((item) => item.id !== id);
    writeLocal(DEMO_UPLOADS_KEY, uploads);
    return;
  }
  await deleteDoc(doc(db, 'ScannerUploads', id));
}

function toIso(value) {
  if (!value) return new Date().toISOString();
  if (typeof value.toDate === 'function') return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return String(value);
}
