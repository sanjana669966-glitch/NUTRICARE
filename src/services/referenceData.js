/**
 * Live reference-data lookups used by NUTRICARE when local OCR needs verified facts.
 * - USDA FoodData Central (Foundation / SR Legacy / Branded by GTIN) for natural
 *   foods and packaged-product nutrition. Requires VITE_USDA_API_KEY or DEMO_KEY
 *   (DEMO_KEY has strict rate limits).
 * - openFDA Drug Label API for medicine composition, uses and warnings.
 *
 * These services return published reference values only. Nothing is fabricated:
 * if no reliable match is found, the caller receives `found: false`.
 */

const USDA_API_KEY = String(import.meta.env.VITE_USDA_API_KEY || 'DEMO_KEY').trim();
const USDA_BASE = 'https://api.nal.usda.gov/fdc/v1/foods/search';
const OPENFDA_BASE = 'https://api.fda.gov/drug/label.json';

const REQUEST_TIMEOUT_MS = 9000;

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function clean(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function round(value, digits = 1) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '';
  return String(Number(n.toFixed(digits)));
}

// USDA nutrient IDs/numbers mapped to NUTRICARE display fields (per 100 g basis).
const NUTRIENT_KEYS = {
  calories: new Set([1008, 2047, 2048, '208']), // Energy kcal
  protein: new Set([1003, '203']),
  carbs: new Set([1005, '205']),
  totalFat: new Set([1004, '204']),
  sugar: new Set([1063, 2000, '269', '269.3']), // Total sugars
  fibre: new Set([1079, '291']),
  sodium: new Set([1093, '307']),
  saturatedFat: new Set([1258, '606']),
  transFat: new Set([1257, '605']),
};

function extractNutrients(food) {
  const list = Array.isArray(food?.foodNutrients) ? food.foodNutrients : [];
  const out = {};
  for (const n of list) {
    const value = Number(n?.value);
    if (!Number.isFinite(value)) continue;
    const ids = [n?.nutrientId, n?.nutrientNumber, n?.nutrientName];
    for (const [key, match] of Object.entries(NUTRIENT_KEYS)) {
      if (out[key] !== undefined) continue;
      // Match by ID/number explicitly; name only as a safe fallback for exact names.
      const idMatch = ids.slice(0, 2).some((v) => match.has(v));
      const nameMatch = match.has('208') ? /^energy$/i.test(clean(n?.nutrientName))
        : match.has('269') ? /^total sugars?$/i.test(clean(n?.nutrientName))
        : match.has('291') ? /^fiber, total dietary$/i.test(clean(n?.nutrientName))
        : match.has('606') ? /^fatty acids, total saturated$/i.test(clean(n?.nutrientName))
        : match.has('605') ? /^fatty acids, total trans$/i.test(clean(n?.nutrientName))
        : match.has('203') ? /^protein$/i.test(clean(n?.nutrientName))
        : match.has('205') ? /^carbohydrate, by difference$/i.test(clean(n?.nutrientName))
        : match.has('204') ? /^total lipid \(fat\)$/i.test(clean(n?.nutrientName))
        : match.has('307') ? /^sodium, na$/i.test(clean(n?.nutrientName))
        : false;
      if (idMatch || nameMatch) {
        out[key] = value;
        break;
      }
    }
  }
  return {
    calories: out.calories !== undefined ? `${round(out.calories, 0)} kcal` : '',
    protein: out.protein !== undefined ? `${round(out.protein)} g` : '',
    carbs: out.carbs !== undefined ? `${round(out.carbs)} g` : '',
    totalFat: out.totalFat !== undefined ? `${round(out.totalFat)} g` : '',
    sugar: out.sugar !== undefined ? `${round(out.sugar)} g` : '',
    fibre: out.fibre !== undefined ? `${round(out.fibre)} g` : '',
    sodium: out.sodium !== undefined ? `${round(out.sodium, 0)} mg` : '',
    saturatedFat: out.saturatedFat !== undefined ? `${round(out.saturatedFat)} g` : '',
    transFat: out.transFat !== undefined ? `${round(out.transFat)} g` : '',
  };
}

function scoreFoodMatch(query, food) {
  const q = clean(query).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const desc = clean(food?.description).toLowerCase();
  if (!q.length || !desc) return -1;
  // Exact phrase in description is strongest.
  const phrase = q.join(' ');
  let score = desc.includes(phrase) ? 100 : 0;
  for (const word of q) {
    if (word.length < 3) continue;
    if (new RegExp(`\\b${word}`, 'i').test(desc)) score += 10;
  }
  // Penalise mismatched branded products (e.g. "banana peanut butter" for "banana").
  if (/peanut butter|sauce|supplement|powder|flavor|flavour|extract|oil|syrup|candy|bar\b/i.test(desc)
    && !/peanut butter|sauce|supplement|powder|flavor|flavour|extract|oil|syrup|candy|bar\b/i.test(phrase)) {
    score -= 40;
  }
  return score;
}

function chooseBestFood(foods, query) {
  if (!Array.isArray(foods) || !foods.length) return null;
  const ranked = foods
    .map((f) => ({ f, score: scoreFoodMatch(query, f) }))
    .sort((a, b) => b.score - a.score);
  const best = ranked[0];
  if (!best || best.score < 10) return null;
  return best.f;
}

function usdaUrl(params) {
  const url = new URL(USDA_BASE);
  url.searchParams.set('api_key', USDA_API_KEY);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return url.toString();
}

/**
 * Look up food nutrition from USDA FoodData Central.
 * Returns { found, description, brand, category, basis, nutrition, source, fdcId, gtin }.
 */
export async function lookupFoodReference({ query = '', gtin = '' } = {}) {
  const barcode = String(gtin || '').replace(/\D/g, '');
  if (barcode.length >= 8 && barcode.length <= 14) {
    const byGtin = await fetchJson(usdaUrl({ query: barcode, pageSize: 5 }));
    const branded = (byGtin?.foods || []).find((f) => String(f?.gtinUpc || '').replace(/\D/g, '') === barcode);
    if (branded) {
      const nutrients = extractNutrients(branded);
      if (Object.values(nutrients).some(Boolean)) {
        return {
          found: true,
          description: clean(branded.description),
          brand: clean(branded.brandName || branded.brandOwner),
          category: clean(branded.foodCategory),
          basis: 'per 100 g (USDA branded entry; check pack label for serving basis)',
          nutrition: nutrients,
          ingredients: clean(branded.ingredients),
          source: `USDA FoodData Central (FDC ID ${branded.fdcId}, GTIN ${barcode})`,
          fdcId: branded.fdcId,
          gtin: barcode,
        };
      }
    }
  }

  const q = clean(query).slice(0, 80);
  if (q.length < 3) return { found: false };
  const data = await fetchJson(usdaUrl({
    query: q,
    dataType: 'Foundation,SR Legacy',
    pageSize: 8,
  }));
  const best = chooseBestFood(data?.foods, q);
  if (!best) return { found: false };
  const nutrition = extractNutrients(best);
  if (!Object.values(nutrition).some(Boolean)) return { found: false };
  return {
    found: true,
    description: clean(best.description),
    brand: '',
    category: clean(best.foodCategory),
    basis: 'per 100 g',
    nutrition,
    ingredients: '',
    source: `USDA FoodData Central (FDC ID ${best.fdcId}, ${best.dataType})`,
    fdcId: best.fdcId,
    gtin: '',
  };
}

function fdaQuote(value) {
  return `"${String(value || '').replace(/"/g, '').trim()}"`;
}

function first(arr) {
  return Array.isArray(arr) && arr.length ? clean(arr[0]) : '';
}

// International non-proprietary name (INN) / US adopted name (USAN) equivalents.
// Only used to find published openFDA labels for the same active substance.
const GENERIC_ALIASES = {
  paracetamol: ['acetaminophen'],
  acetaminophen: ['paracetamol'],
  amoxicillin: ['amoxicillin'],
  'salbutamol': ['albuterol'],
  albuterol: ['salbutamol'],
  'ibuprofen': ['ibuprofen'],
};

function genericSearchTerms(generic, activeIngredients) {
  const raw = [generic, ...(Array.isArray(activeIngredients) ? activeIngredients : [])]
    .map((x) => clean(x)
      .replace(/^(?:each\s+(?:tablet|capsule|ml|5ml|tube|spray|sachet)\s+contains?|contains?|composition|active\s+ingredient(?:s)?)\s*[:\-]?\s*/i, '')
      .replace(/\b(?:ip|bp|usp|ph\.?\s*eur\.?)\b/gi, '')
      .replace(/\d+(\.\d+)?\s*(?:mg|mcg|g|ml|iu|%|w\/w|w\/v).*$/i, '')
      .replace(/[(),;:/]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim())
    .filter((x) => x.length >= 3 && x.length <= 60 && !/\b(?:tablet|capsule|syrup|cream|ointment|powder|excipient)\b/i.test(x));
  const terms = [];
  for (const term of raw) {
    if (!terms.includes(term.toLowerCase())) terms.push(term.toLowerCase());
    for (const alias of GENERIC_ALIASES[term.toLowerCase()] || []) {
      if (!terms.includes(alias)) terms.push(alias);
    }
  }
  return terms.slice(0, 5);
}

/**
 * Look up a published drug label from openFDA using OCR-visible generic/active
 * ingredient or product name. Never guesses from pill appearance.
 * Returns { found, ...labelFields, source }.
 */
export async function lookupDrugReference({ name = '', generic = '', activeIngredients = [] } = {}) {
  const queries = [];
  for (const g of genericSearchTerms(generic, activeIngredients)) {
    queries.push(`openfda.generic_name:${fdaQuote(g)}`);
    queries.push(`openfda.substance_name:${fdaQuote(g)}`);
  }
  const cleanName = clean(name).replace(/\b(tablet|capsule|syrup|injection|cream|ointment|powder|ip|bp|usp|mg|mcg|ml)\b/gi, '').trim();
  if (cleanName.length >= 3) queries.push(`openfda.brand_name:${fdaQuote(cleanName)}`);
  if (!queries.length) return { found: false };

  // Search most specific first; each query is a real openFDA label search.
  for (const q of queries.slice(0, 4)) {
    const data = await fetchJson(`${OPENFDA_BASE}?search=${encodeURIComponent(q)}&limit=3`);
    const result = Array.isArray(data?.results) ? data.results[0] : null;
    if (!result) continue;
    const openfda = result.openfda || {};
    const warnings = [...new Set([first(result.warnings), first(result.do_not_use), first(result.ask_doctor),
      first(result.ask_doctor_or_pharmacist), first(result.stop_use), first(result.drug_interactions)]
      .filter(Boolean))].join(' ');
    if (!warnings && !first(result.indications_and_usage)) continue;
    return {
      found: true,
      brandName: first(openfda.brand_name) || cleanName,
      genericName: first(openfda.generic_name) || clean(generic),
      activeIngredients: (Array.isArray(openfda.substance_name) ? openfda.substance_name.slice(0, 8) : []),
      purpose: first(result.purpose),
      usedFor: first(result.indications_and_usage),
      howItWorks: '',
      commonSideEffects: first(result.adverse_reactions),
      seriousWarnings: [...new Set([first(result.warnings), first(result.do_not_use), first(result.stop_use)].filter(Boolean))].join(' ').slice(0, 2200),
      allergyWarnings: first(result.allergy_warnings) || first(result.contraindications),
      interactions: first(result.drug_interactions),
      children: first(result.pediatric_use),
      adults: first(result.indications_and_usage),
      elderly: first(result.geriatric_use),
      pregnancy: first(result.pregnancy_or_breast_feeding),
      storage: first(result.storage_and_handling),
      source: `openFDA Drug Label API${first(openfda.set_id) ? ` (SET ID ${first(openfda.set_id)})` : ''}`,
      query: q,
    };
  }
  return { found: false };
}
