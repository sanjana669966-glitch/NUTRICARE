import { auth, firebaseReady } from './firebase';

const API_BASE = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

function endpoint() {
  // Same-origin /api/scan works for Vercel-style hosting. For GitHub Pages frontend + separate backend,
  // set VITE_API_BASE_URL=https://your-backend.example.com
  return `${API_BASE}/api/scan`;
}

async function getIdToken() {
  if (!firebaseReady || !auth?.currentUser) return null;
  return auth.currentUser.getIdToken();
}

export async function analyzeScanWithAI({ type, language, extractedText, imageDataUrl, profile, consent }) {
  const token = await getIdToken();
  if (!token) {
    return { ok: false, reason: 'auth_required', analysis: null };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await fetch(endpoint(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        type,
        language,
        extractedText: String(extractedText || '').slice(0, 18000),
        imageDataUrl: imageDataUrl || '',
        profile: profile || {},
        consent: consent === true,
      }),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, reason: data?.reason || 'request_failed', analysis: null };
    }
    return {
      ok: data?.ok === true,
      reason: data?.reason || (data?.ok ? 'ok' : 'unknown'),
      analysis: data?.analysis || null,
      model: data?.model || null,
    };
  } catch (error) {
    return { ok: false, reason: error?.name === 'AbortError' ? 'timeout' : 'network_error', analysis: null };
  } finally {
    clearTimeout(timeout);
  }
}

export function scanAiConfiguredHint() {
  return Boolean(API_BASE) || !import.meta.env.PROD;
}
