import { deleteObject, getBlob, ref, uploadBytesResumable } from 'firebase/storage';
import { storage, firebaseReady } from './firebase';

const safeName = (name) => String(name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80);

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Uploads to Firebase Storage when configured; stores a small preview locally in demo mode. */
export async function uploadScanFile(user, file, type, onProgress = () => {}) {
  const uid = user?.uid || 'demo-user';

  if (!firebaseReady) {
    for (const value of [15, 40, 70, 90, 100]) {
      onProgress(value);
      await delay(90);
    }
    let previewUrl = null;
    if (file.type.startsWith('image/') && file.size < 1_500_000) {
      try {
        previewUrl = await readAsDataUrl(file);
      } catch (error) {
        console.warn('[NUTRICARE] Preview could not be created.', error);
      }
    }
    return {
      path: null,
      previewUrl,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type,
      type,
    };
  }

  const path = `users/${uid}/scans/${type}/${Date.now()}_${safeName(file.name)}`;
  const fileRef = ref(storage, path);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(fileRef, file, { contentType: file.type || 'application/octet-stream' });
    task.on(
      'state_changed',
      (snapshot) => onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)),
      (error) => reject(error),
      async () => {
        try {
          let previewUrl = null;
          if (file.type.startsWith('image/')) {
            const blob = await getBlob(fileRef);
            previewUrl = URL.createObjectURL(blob);
          }
          resolve({
            path,
            previewUrl,
            fileName: file.name,
            fileSize: file.size,
            mimeType: file.type,
            type,
          });
        } catch (error) {
          reject(error);
        }
      },
    );
  });
}

export async function getScanPreview(record) {
  if (!record) return null;
  if (!firebaseReady || !record.path) return record.previewUrl || null;
  try {
    return URL.createObjectURL(await getBlob(ref(storage, record.path)));
  } catch (error) {
    console.warn('[NUTRICARE] Could not open the stored file.', error);
    return null;
  }
}

export async function deleteScanFile(record) {
  if (!firebaseReady || !record?.path) return;
  try {
    await deleteObject(ref(storage, record.path));
  } catch (error) {
    console.warn('[NUTRICARE] Could not delete the stored file.', error);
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
