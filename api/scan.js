import crypto from 'node:crypto';
import OpenAI from 'openai';

// Secure scan-analysis endpoint for NUTRICARE.
// Required server env: OPENAI_API_KEY, FIREBASE_PROJECT_ID
// Optional: OPENAI_MODEL, CORS_ORIGIN, SCAN_RATE_LIMIT_MAX, SCAN_RATE_LIMIT_WINDOW_MS

const ALLOWED_TYPES = new Set(['report', 'medicine', 'xray', 'food', 'other']);
const ALLOWED_LANGS = new Set(['en', 'te', 'kn', 'hi', 'ta', 'ur', 'ml']);
const MAX_TEXT_CHARS = 18000;
const MAX_IMAGE_DATA_URL_CHARS = 2_800_000; // ~2MB base64 payload guard
const MAX_BODY_BYTES = 3_500_000;
const RATE_MAX = Number(process.env.SCAN_RATE_LIMIT_MAX || 20);
const RATE_WINDOW_MS = Number(process.env.SCAN_RATE_LIMIT_WINDOW_MS || 10 * 60 * 1000);

const rateStore = globalThis.__nutricareScanRateStore || new Map();
globalThis.__nutricareScanRateStore = rateStore;

const jwksCache = globalThis.__nutricareJwksCache || { keys: null, fetchedAt: 0 };
globalThis.__nutricareJwksCache = jwksCache;

function corsOrigin(req) {
  const configured = String(process.env.CORS_ORIGIN || '').trim();
  if (configured) return configured;
  const origin = String(req.headers?.origin || '').trim();
  // Allow same-origin / local dev / GitHub Pages project by default. Auth still required.
  if (!origin) return '*';
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return origin;
  if (/^https:\/\/[a-z0-9-]+\.github\.io$/i.test(origin)) return origin;
  return origin;
}

function setCors(req, res) {
  const origin = corsOrigin(req);
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');
}

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function safeString(value, max) {
  return String(value ?? '').slice(0, max);
}

function isDataImageUrl(value) {
  return /^data:image\/(png|jpeg|jpg|webp);base64,[a-z0-9+/=\s]+$/i.test(String(value || ''));
}

function getBearer(req) {
  const header = String(req.headers?.authorization || '');
  const m = header.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : '';
}

function base64urlDecode(input) {
  const normalized = String(input).replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

function parseJwt(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('INVALID_TOKEN');
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(base64urlDecode(headerB64).toString('utf8'));
  const payload = JSON.parse(base64urlDecode(payloadB64).toString('utf8'));
  const signature = base64urlDecode(sigB64);
  const signed = `${headerB64}.${payloadB64}`;
  return { header, payload, signature, signed };
}

async function getJwks() {
  const now = Date.now();
  if (jwksCache.keys && now - jwksCache.fetchedAt < 60 * 60 * 1000) return jwksCache.keys;
  const res = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  if (!res.ok) throw new Error('JWKS_FETCH_FAILED');
  const data = await res.json();
  jwksCache.keys = Array.isArray(data.keys) ? data.keys : [];
  jwksCache.fetchedAt = now;
  return jwksCache.keys;
}

async function verifyFirebaseIdToken(token) {
  const projectId = String(process.env.FIREBASE_PROJECT_ID || '').trim();
  if (!projectId) throw new Error('AUTH_NOT_CONFIGURED');
  const { header, payload, signature, signed } = parseJwt(token);
  if (header.alg !== 'RS256' || !header.kid) throw new Error('INVALID_TOKEN');
  const keys = await getJwks();
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error('INVALID_TOKEN');
  const key = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  const ok = crypto.verify('RSA-SHA256', Buffer.from(signed), key, signature);
  if (!ok) throw new Error('INVALID_TOKEN');
  const now = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId) throw new Error('INVALID_TOKEN');
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) throw new Error('INVALID_TOKEN');
  if (!payload.sub || typeof payload.sub !== 'string') throw new Error('INVALID_TOKEN');
  if (!payload.exp || Number(payload.exp) <= now) throw new Error('TOKEN_EXPIRED');
  if (payload.auth_time && Number(payload.auth_time) > now + 300) throw new Error('INVALID_TOKEN');
  return { uid: payload.sub };
}

function checkRateLimit(key) {
  const now = Date.now();
  const entry = rateStore.get(key);
  if (!entry || entry.resetAt <= now) {
    rateStore.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return { ok: true };
  }
  if (entry.count >= RATE_MAX) return { ok: false, retryAfterMs: entry.resetAt - now };
  entry.count += 1;
  return { ok: true };
}

function clientIp(req) {
  const xf = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  return xf || req.socket?.remoteAddress || 'unknown';
}

function buildSystemPrompt(language, type) {
  const base = [
    'You are NUTRICARE Scanner AI, a cautious health-literacy assistant.',
    'Use ONLY the provided extracted text/image. Never invent missing values, units, reference ranges, product or medicine names, ingredients, dosages, dates, diagnoses, or findings.',
    'If something is unreadable or not visible, leave that field empty and say it is unclear/not visible; ask the user to upload a clearer image or verify with a doctor/pharmacist as appropriate.',
    'Do not diagnose. Do not prescribe. Do not give dosage or self-medication advice. Do not tell the user to start, stop, or change prescribed treatment.',
    'Give simple, practical, non-alarmist guidance. Mention urgent medical attention only when clearly justified by the provided result/report text.',
    `Reply in language code: ${language}.`,
    'Return ONLY valid JSON (no markdown).',
  ];
  if (type === 'xray') {
    base.splice(3, 0,
      'For X-rays: this is an educational visual assist, not a validated clinical radiology service or diagnosis.',
      'Describe only what is actually visible: bone alignment, visible/suspected fractures, joint spaces, chest/lung appearance, heart size/silhouette and swelling when relevant to the body part.',
      'Clearly separate normal-appearing observations, suspected abnormalities, and findings quoted from a written radiologist report.',
      'If the image is low quality, cropped, over/underexposed, or the type/body part is uncertain, say so explicitly and ask for a clearer image and a radiologist report.',
      'Never claim a definite fracture or exact disease from the image alone.',
    );
  }
  return base.join(' ');
}

function buildUserPrompt({ type, extractedText, profile, hasImage }) {
  const profileSummary = {
    age: profile?.age || null,
    gender: profile?.gender || null,
    allergies: Array.isArray(profile?.allergies) ? profile.allergies.slice(0, 10) : (profile?.allergies || null),
    conditions: Array.isArray(profile?.conditions) ? profile.conditions.slice(0, 10) : (profile?.conditions || null),
    dietPreference: profile?.dietPreference || null,
  };

  const common = `User profile (use only for general relevance, may be incomplete): ${JSON.stringify(profileSummary)}\nScan type: ${type}\nExtracted text (may be incomplete):\n${extractedText || '[none]'}`;

  const xrayTypeHint = profile?.xrayType ? `User-selected/confirmed X-ray type: ${safeString(profile.xrayType, 40)}.` : '';
  const schemas = {
    report: `Return JSON: {"summary":"string","plainLanguageSummary":"string","reportCategory":"string","abnormalFindings":[{"test":"string","concern":"string","whatItMayMean":"string","foodLifestyleTips":["string"],"doctor":"string"}],"urgentFindings":["string"],"normalFindingsNote":"string","doctorAdvice":"string","disclaimer":"string"}. Covers blood, urine and other lab reports. Focus on explaining values already present. Do not output numeric test values/ranges (frontend handles numbers).`,
    xray: `Return JSON: {"xrayType":"string","bodyPart":"string","typeConfidence":"identified or unclear","view":"string","normalAppearing":["string"],"suspectedAbnormalities":["string"],"confirmedReportFindings":["string"],"simpleExplanation":"string","limitations":["string"],"suggestedSpecialist":"string","urgency":"string","disclaimer":"string"}. ${xrayTypeHint} Identify the X-ray type and body part only when supported by a visible marker/anatomy or the attached image; otherwise set typeConfidence to "unclear" and ask the user to confirm the type. Separate normal-appearing observations from suspected abnormalities. Populate confirmedReportFindings ONLY when a written radiologist report/impression is actually provided. Never claim an exact fracture or disease from the image alone; explain limitations and recommend a qualified radiologist/doctor.`,
    medicine: `Return JSON: {"summary":"string","brandName":"string","genericName":"string","strength":"string","form":"string","commonUses":["string"],"howItWorks":"string","commonSideEffects":["string"],"precautions":["string"],"allergyWarnings":["string"],"storage":"string","expiryDate":"string","manufactureDate":"string","prescriptionStatus":"string","ageWarnings":["string"],"expiredConcern":"string","unclear":["string"],"disclaimer":"string"}. Transcribe only readable label details; never give dosage or self-medication advice. If a field is not visible, use empty string/empty array and list it in unclear.`,
    food: `Return JSON: {"summary":"string","brandName":"string","productName":"string","ingredients":"string","nutritionBasis":"string","nutrition":{"calories":"string","protein":"string","carbs":"string","totalFat":"string","sugar":"string","fibre":"string","sodium":"string","saturatedFat":"string","transFat":"string"},"additivesOrPreservatives":["string"],"allergens":["string"],"cautionIngredients":[{"item":"string","reason":"string","whoShouldLimit":"string"}],"expiryDate":"string","storage":"string","suitability":"string","healthierAlternatives":["string"],"unclear":["string"],"disclaimer":"string"}. nutritionBasis must state the exact printed basis (for example "per 100 g", "per serving (30 g)", "per pack") or be empty if not printed. Include only additives/preservatives, allergens, dates and nutrition values actually visible on the label. Base concerns on visible label info only.`,
    other: `Return JSON: {"summary":"string","documentType":"string","keyFindings":["string"],"simpleExplanation":"string","precautions":["string"],"nextSteps":["string"],"doctorAdvice":"string","disclaimer":"string"}. Only use visible/readable content. If unclear, say unclear.`,
  };

  const imageNote = type === 'xray'
    ? (hasImage
      ? 'An X-ray image is attached. Examine visible anatomy only; do not diagnose or fabricate findings. OCR text, if any, is only printed markers or a written radiology report.'
      : 'No X-ray image is attached. Do not describe image findings; only mention information actually present in the extracted text and state that visual analysis is unavailable.')
    : (hasImage ? 'An image is attached. Use it only to read visible label/report content; if unclear, say unclear.' : 'No image attached.');
  return `${common}\n\n${imageNote}\n\n${schemas[type] || schemas.report}`;
}

function safeJsonParse(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  try { return JSON.parse(raw); } catch {}
  const m = raw.match(/\{[\s\S]*\}/);
  if (m) {
    try { return JSON.parse(m[0]); } catch {}
  }
  return null;
}

function normalizeResult(type, obj) {
  const o = obj && typeof obj === 'object' ? obj : {};
  const arr = (v) => (Array.isArray(v) ? v.map((x) => safeString(x, 300)).filter(Boolean).slice(0, 20) : []);
  if (type === 'report') {
    return {
      summary: safeString(o.summary, 1000),
      plainLanguageSummary: safeString(o.plainLanguageSummary, 1500),
      reportCategory: safeString(o.reportCategory, 60),
      abnormalFindings: Array.isArray(o.abnormalFindings) ? o.abnormalFindings.slice(0, 30).map((f) => ({
        test: safeString(f?.test, 120),
        concern: safeString(f?.concern, 300),
        whatItMayMean: safeString(f?.whatItMayMean, 400),
        foodLifestyleTips: arr(f?.foodLifestyleTips),
        doctor: safeString(f?.doctor, 120),
      })) : [],
      urgentFindings: arr(o.urgentFindings),
      normalFindingsNote: safeString(o.normalFindingsNote, 500),
      doctorAdvice: safeString(o.doctorAdvice, 800),
      disclaimer: safeString(o.disclaimer, 800),
    };
  }
  if (type === 'xray') {
    return {
      xrayType: safeString(o.xrayType, 80),
      bodyPart: safeString(o.bodyPart, 80),
      typeConfidence: safeString(o.typeConfidence, 30),
      view: safeString(o.view, 60),
      normalAppearing: arr(o.normalAppearing),
      suspectedAbnormalities: arr(o.suspectedAbnormalities),
      confirmedReportFindings: arr(o.confirmedReportFindings),
      simpleExplanation: safeString(o.simpleExplanation, 1500),
      limitations: arr(o.limitations),
      suggestedSpecialist: safeString(o.suggestedSpecialist, 160),
      urgency: safeString(o.urgency, 300),
      disclaimer: safeString(o.disclaimer, 800),
    };
  }
  if (type === 'medicine') {
    return {
      summary: safeString(o.summary, 1000),
      brandName: safeString(o.brandName, 120),
      genericName: safeString(o.genericName, 200),
      strength: safeString(o.strength, 120),
      form: safeString(o.form, 60),
      commonUses: arr(o.commonUses),
      howItWorks: safeString(o.howItWorks, 600),
      commonSideEffects: arr(o.commonSideEffects),
      precautions: arr(o.precautions),
      allergyWarnings: arr(o.allergyWarnings),
      storage: safeString(o.storage, 200),
      expiryDate: safeString(o.expiryDate, 60),
      manufactureDate: safeString(o.manufactureDate, 60),
      prescriptionStatus: safeString(o.prescriptionStatus, 120),
      ageWarnings: arr(o.ageWarnings),
      expiredConcern: safeString(o.expiredConcern, 300),
      unclear: arr(o.unclear),
      disclaimer: safeString(o.disclaimer, 800),
    };
  }
  if (type === 'food') {
    const n = o.nutrition && typeof o.nutrition === 'object' ? o.nutrition : {};
    return {
      summary: safeString(o.summary, 1000),
      brandName: safeString(o.brandName, 120),
      productName: safeString(o.productName, 160),
      ingredients: safeString(o.ingredients, 1400),
      nutritionBasis: safeString(o.nutritionBasis, 80),
      nutrition: {
        calories: safeString(n.calories, 60),
        protein: safeString(n.protein, 60),
        carbs: safeString(n.carbs, 60),
        totalFat: safeString(n.totalFat, 60),
        sugar: safeString(n.sugar, 60),
        fibre: safeString(n.fibre, 60),
        sodium: safeString(n.sodium, 60),
        saturatedFat: safeString(n.saturatedFat, 60),
        transFat: safeString(n.transFat, 60),
      },
      additivesOrPreservatives: arr(o.additivesOrPreservatives),
      allergens: arr(o.allergens),
      cautionIngredients: Array.isArray(o.cautionIngredients) ? o.cautionIngredients.slice(0, 20).map((c) => ({
        item: safeString(c?.item, 120),
        reason: safeString(c?.reason, 300),
        whoShouldLimit: safeString(c?.whoShouldLimit, 200),
      })) : [],
      expiryDate: safeString(o.expiryDate, 60),
      storage: safeString(o.storage, 200),
      suitability: safeString(o.suitability, 200),
      healthierAlternatives: arr(o.healthierAlternatives),
      unclear: arr(o.unclear),
      disclaimer: safeString(o.disclaimer, 800),
    };
  }
  if (type === 'other') {
    return {
      summary: safeString(o.summary, 1000),
      documentType: safeString(o.documentType, 120),
      keyFindings: arr(o.keyFindings),
      simpleExplanation: safeString(o.simpleExplanation, 1500),
      precautions: arr(o.precautions),
      nextSteps: arr(o.nextSteps),
      doctorAdvice: safeString(o.doctorAdvice, 800),
      disclaimer: safeString(o.disclaimer, 800),
    };
  }
  return o;
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error('BODY_TOO_LARGE');
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  return JSON.parse(raw);
}

export default async function handler(req, res) {
  setCors(req, res);
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'POST') {
    json(res, 405, { error: 'Method not allowed' });
    return;
  }

  const apiKey = String(process.env.OPENAI_API_KEY || '').trim();
  if (!apiKey) {
    json(res, 200, { ok: false, reason: 'not_configured', analysis: null });
    return;
  }

  let auth;
  try {
    const token = getBearer(req);
    if (!token) {
      json(res, 401, { ok: false, reason: 'auth_required' });
      return;
    }
    auth = await verifyFirebaseIdToken(token);
  } catch (error) {
    const reason = error?.message === 'AUTH_NOT_CONFIGURED' ? 'auth_not_configured' : 'invalid_auth';
    json(res, reason === 'auth_not_configured' ? 500 : 401, { ok: false, reason });
    return;
  }

  const rl = checkRateLimit(`${auth.uid}:${clientIp(req)}`);
  if (!rl.ok) {
    res.setHeader('Retry-After', String(Math.ceil((rl.retryAfterMs || 60000) / 1000)));
    json(res, 429, { ok: false, reason: 'rate_limited' });
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (error) {
    json(res, 400, { ok: false, reason: error?.message === 'BODY_TOO_LARGE' ? 'body_too_large' : 'invalid_json' });
    return;
  }

  const type = safeString(body?.type, 40).toLowerCase();
  const language = ALLOWED_LANGS.has(body?.language) ? body.language : 'en';
  const extractedText = safeString(body?.extractedText, MAX_TEXT_CHARS);
  const imageDataUrl = typeof body?.imageDataUrl === 'string' ? body.imageDataUrl : '';
  const consent = body?.consent === true;
  const profile = body?.profile && typeof body.profile === 'object' ? body.profile : {};

  if (!ALLOWED_TYPES.has(type)) {
    json(res, 400, { ok: false, reason: 'invalid_type' });
    return;
  }
  if (!consent) {
    json(res, 400, { ok: false, reason: 'consent_required' });
    return;
  }
  if (!extractedText && !imageDataUrl) {
    json(res, 400, { ok: false, reason: 'missing_input' });
    return;
  }
  if (imageDataUrl && (!isDataImageUrl(imageDataUrl) || imageDataUrl.length > MAX_IMAGE_DATA_URL_CHARS)) {
    json(res, 400, { ok: false, reason: 'invalid_image' });
    return;
  }

  try {
    const client = new OpenAI({ apiKey });
    const defaultModel = type === 'xray'
      ? String(process.env.OPENAI_VISION_MODEL || process.env.OPENAI_MODEL || 'gpt-4o-mini').trim()
      : String(process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
    const model = defaultModel || 'gpt-4o-mini';
    const userText = buildUserPrompt({ type, extractedText, profile, hasImage: Boolean(imageDataUrl) });

    const userContent = [{ type: 'text', text: userText }];
    if (imageDataUrl) {
      // Vision-capable model; only sent with explicit consent. X-rays use higher detail for bone/lung review.
      userContent.push({ type: 'image_url', image_url: { url: imageDataUrl, detail: type === 'xray' ? 'high' : 'low' } });
    }

    const response = await client.chat.completions.create({
      model,
      temperature: 0.2,
      max_tokens: type === 'xray' ? 1600 : 1200,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: buildSystemPrompt(language, type) },
        { role: 'user', content: userContent },
      ],
    });

    const outputText = safeString(response?.choices?.[0]?.message?.content || '', 20000);
    const parsed = safeJsonParse(outputText);
    if (!parsed) {
      json(res, 200, { ok: false, reason: 'invalid_ai_response', analysis: null });
      return;
    }

    json(res, 200, {
      ok: true,
      type,
      language,
      model,
      analysis: normalizeResult(type, parsed),
    });
  } catch (error) {
    // Do not leak upstream details/keys.
    const status = Number(error?.status || error?.response?.status || 0);
    if (status === 429) {
      json(res, 429, { ok: false, reason: 'upstream_rate_limited' });
      return;
    }
    json(res, 200, { ok: false, reason: 'upstream_error', analysis: null });
  }
}

