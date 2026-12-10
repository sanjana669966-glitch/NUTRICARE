/**
 * Scan file storage.
 * - If Firebase Storage is configured/available: uploads the file to the user's private Storage path.
 * - If not (no Blaze/Storage/local demo): falls back to local-only metadata (no file upload).
 * Scan metadata/results are saved separately in Firestore/local history; large image data is not stored in Firestore.
 */

import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { firebaseReady, storage } from './firebase';

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function safeName(name = 'scan') {
  return String(name).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'scan';
}

function uidOf(user) {
  return user?.uid || user?.id || 'anonymous';
}

function storageUsable(user) {
  return Boolean(firebaseReady && storage && user?.uid && !user?.isAnonymous && !user?.isLocal);
}

/** Uploads scan file to Firebase Storage when available; otherwise returns local metadata only. */
export async function uploadScanFile(user, file, type, onProgress = () => {}) {
  if (!storageUsable(user)) {
    for (const value of [20, 60, 100]) { onProgress(value); await delay(30); }
    let previewUrl = null;
    if (file?.type?.startsWith('image/')) {
      try { previewUrl = URL.createObjectURL(file); } catch { previewUrl = null; }
    }
    return {
      path: null,
      previewUrl,
      downloadUrl: null,
      fileName: file?.name || 'scan',
      fileSize: file?.size || 0,
      mimeType: file?.type || '',
      type,
      storage: 'local',
    };
  }

  const path = `users/${uidOf(user)}/scans/${type}/${Date.now()}_${safeName(file?.name)}`;
  const objectRef = ref(storage, path);

  await new Promise((resolve, reject) => {
    const task = uploadBytesResumable(objectRef, file, { contentType: file?.type || 'application/octet-stream' });
    task.on('state_changed', (snap) => {
      const pct = snap.totalBytes ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100) : 0;
      onProgress(pct);
    }, reject, () => resolve());
  });

  let downloadUrl = null;
  try { downloadUrl = await getDownloadURL(objectRef); } catch { downloadUrl = null; }
  return {
    path,
    previewUrl: null, // do not persist object/data URLs in Firestore; use storage path/download URL when available
    downloadUrl,
    fileName: file?.name || 'scan',
    fileSize: file?.size || 0,
    mimeType: file?.type || '',
    type,
    storage: 'firebase',
  };
}

/** Backward-compatible alias. */
export async function prepareScanFile(user, file, type, onProgress = () => {}) {
  return uploadScanFile(user, file, type, onProgress);
}

export async function getScanPreview(record) {
  if (!record) return null;
  if (record.previewUrl) return record.previewUrl;
  if (record.downloadUrl) return record.downloadUrl;
  if (record.path && firebaseReady && storage) {
    try { return await getDownloadURL(ref(storage, record.path)); } catch { return null; }
  }
  return null;
}

export async function deleteScanFile(record) {
  if (record?.path && firebaseReady && storage) {
    try { await deleteObject(ref(storage, record.path)); } catch (error) {
      // Missing file / no-storage is non-fatal for history deletion.
      console.warn('[NUTRICARE] Could not delete storage file (continuing).', error?.code || error?.message || error);
    }
  }
}

/** Releases a temporary object URL after a saved upload is removed. */
export function revokeScanPreview(record) {
  const url = record?.previewUrl;
  if (typeof url === 'string' && url.startsWith('blob:')) {
    URL.revokeObjectURL(url);
  }
}

export function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
