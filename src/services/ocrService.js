/**
 * Browser-side OCR. Workers and PDF tooling are loaded lazily so the rest of
 * the application stays fast. Text output is always treated as unverified.
 */

let workerPromise = null;

async function getWorker(onProgress = () => {}) {
  if (!workerPromise) {
    workerPromise = import('tesseract.js').then(({ createWorker }) =>
      createWorker('eng', 1, {
        logger: (message) => {
          if (message.status === 'recognizing text') onProgress(Math.round(message.progress * 100));
        },
      }),
    );
  }
  return workerPromise;
}

async function pdfToDataUrls(file, onProgress = () => {}) {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const buffer = await file.arrayBuffer();
  const document = await pdfjs.getDocument({ data: buffer }).promise;
  if (!document.numPages) throw new Error('EMPTY_PDF');
  const pageCount = Math.min(document.numPages, 6); // cap for browser performance
  const images = [];
  for (let i = 1; i <= pageCount; i += 1) {
    const page = await document.getPage(i);
    const viewport = page.getViewport({ scale: 1.8 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const context = canvas.getContext('2d');
    await page.render({ canvasContext: context, viewport }).promise;
    images.push(canvas.toDataURL('image/png'));
    onProgress(Math.round((i / pageCount) * 10));
  }
  return { images, pageCount, totalPages: document.numPages };
}

export async function extractTextFromFile(file, onProgress = () => {}) {
  onProgress(2);
  const worker = await getWorker((p) => onProgress(10 + Math.round(p * 0.85)));
  const sources = [];
  if (file.type === 'application/pdf') {
    const pdf = await pdfToDataUrls(file, onProgress);
    sources.push(...pdf.images);
  } else {
    sources.push(file);
  }
  let text = '';
  for (let i = 0; i < sources.length; i += 1) {
    const result = await worker.recognize(sources[i], {}, { text: true });
    const chunk = (result.data?.text || '').trim();
    if (chunk) text += (text ? '\n\n' : '') + chunk;
    onProgress(10 + Math.round(((i + 1) / sources.length) * 88));
  }
  onProgress(100);
  return text.replace(/\n{3,}/g, '\n\n').trim();
}
const clean = (value) => String(value || '').replace(/\s+/g, ' ').trim();
const norm = (value) => clean(value).toLowerCase();

function toNumber(value) {
  const m = String(value || '').replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}

function parseRange(text) {
  const s = String(text || '');
  const m = s.match(/(-?\d+(?:\.\d+)?)\s*(?:-|to|\u2013|\u2014|\.\.)\s*(-?\d+(?:\.\d+)?)/i);
  if (!m) return { low: null, high: null };
  const low = Number(m[1]);
  const high = Number(m[2]);
  if (!Number.isFinite(low) || !Number.isFinite(high) || high < low) return { low: null, high: null };
  return { low, high };
}

// Common adult fallback ranges (general guidance only). Report range is preferred.
const REPORT_TESTS = [
  { key: 'hemoglobin', label: 'Hemoglobin (Hb)', patterns: ['hemoglobin', 'haemoglobin', 'hb'], unit: 'g/dL', low: 12, high: 16, meaning: 'Carries oxygen in blood.', lowAdvice: 'May suggest anemia/low iron; eat iron-rich foods and consult a doctor.', highAdvice: 'Can happen with dehydration or other causes; confirm with a doctor.' },
  { key: 'rbc', label: 'RBC Count', patterns: ['rbc', 'red blood cell'], unit: 'million/uL', low: 4.0, high: 5.5, meaning: 'Red blood cells carry oxygen.', lowAdvice: 'May relate to anemia, blood loss, or nutrition gaps.', highAdvice: 'May relate to dehydration or other conditions; needs clinical review.' },
  { key: 'wbc', label: 'WBC Count', patterns: ['wbc', 'white blood cell', 'total leucocyte', 'tlc'], unit: 'cells/uL', low: 4000, high: 11000, meaning: 'White blood cells help fight infection.', lowAdvice: 'Low immunity risk; avoid infections and consult doctor.', highAdvice: 'May indicate infection/inflammation; get medical advice.' , criticalHigh: 30000, criticalLow: 2000},
  { key: 'platelets', label: 'Platelet Count', patterns: ['platelet', 'plt'], unit: '/uL', low: 150000, high: 450000, meaning: 'Platelets help blood clot.', lowAdvice: 'Can increase bleeding risk; seek medical advice.', highAdvice: 'May increase clotting risk; needs doctor review.', criticalLow: 50000 },
  { key: 'hematocrit', label: 'Hematocrit (PCV)', patterns: ['hematocrit', 'haematocrit', 'pcv', 'packed cell volume'], unit: '%', low: 36, high: 48, meaning: 'Percentage of blood made of red cells.', lowAdvice: 'May suggest anemia or blood loss.', highAdvice: 'May suggest dehydration or other causes.' },
  { key: 'mcv', label: 'MCV', patterns: ['mcv', 'mean corpuscular volume'], unit: 'fL', low: 80, high: 100, meaning: 'Average red blood cell size.', lowAdvice: 'Often seen with iron deficiency.', highAdvice: 'May be seen with B12/folate deficiency or other causes.' },
  { key: 'mch', label: 'MCH', patterns: ['mch', 'mean corpuscular hemoglobin'], unit: 'pg', low: 27, high: 33, meaning: 'Average hemoglobin in a red blood cell.', lowAdvice: 'May suggest iron deficiency.', highAdvice: 'Needs clinical correlation.' },
  { key: 'mchc', label: 'MCHC', patterns: ['mchc'], unit: 'g/dL', low: 32, high: 36, meaning: 'Hemoglobin concentration in red blood cells.', lowAdvice: 'May suggest iron deficiency anemia.', highAdvice: 'Needs clinical correlation.' },
  { key: 'neutrophils', label: 'Neutrophils', patterns: ['neutrophil'], unit: '%', low: 40, high: 75, meaning: 'Immune cells that fight bacterial infection.', lowAdvice: 'May increase infection risk.', highAdvice: 'May suggest infection/inflammation.' },
  { key: 'lymphocytes', label: 'Lymphocytes', patterns: ['lymphocyte'], unit: '%', low: 20, high: 45, meaning: 'Immune cells for viral defense and immunity.', lowAdvice: 'Can occur with stress/illness; review with doctor.', highAdvice: 'May occur with infections; review clinically.' },
  { key: 'eosinophils', label: 'Eosinophils', patterns: ['eosinophil'], unit: '%', low: 1, high: 6, meaning: 'Cells linked to allergy and some infections.', lowAdvice: 'Usually not concerning alone.', highAdvice: 'May suggest allergy, asthma, or parasites.' },
  { key: 'glucose', label: 'Blood Sugar / Glucose', patterns: ['fasting glucose', 'blood sugar', 'glucose', 'fbs', 'rbs'], unit: 'mg/dL', low: 70, high: 140, meaning: 'Sugar level in blood.', lowAdvice: 'Low sugar can be urgent if symptomatic; take medical advice.', highAdvice: 'May suggest prediabetes/diabetes risk; confirm with doctor.', criticalLow: 54, criticalHigh: 300 },
  { key: 'hba1c', label: 'HbA1c', patterns: ['hba1c', 'a1c', 'glycated'], unit: '%', low: 4, high: 5.6, meaning: 'Average blood sugar over about 3 months.', lowAdvice: 'Low values are uncommon; discuss with doctor.', highAdvice: 'May suggest diabetes/prediabetes; consult doctor.', criticalHigh: 9 },
  { key: 'cholesterol', label: 'Total Cholesterol', patterns: ['total cholesterol', 'cholesterol'], unit: 'mg/dL', low: 0, high: 200, meaning: 'Fat in blood; high levels can affect heart health.', lowAdvice: 'Usually not a concern unless very low.', highAdvice: 'Reduce fried/saturated foods and consult doctor.', criticalHigh: 300 },
  { key: 'ldl', label: 'LDL Cholesterol', patterns: ['ldl'], unit: 'mg/dL', low: 0, high: 100, meaning: '“Bad” cholesterol.', lowAdvice: 'Usually not concerning.', highAdvice: 'Heart risk may increase; lifestyle changes and doctor review help.', criticalHigh: 190 },
  { key: 'hdl', label: 'HDL Cholesterol', patterns: ['hdl'], unit: 'mg/dL', low: 40, high: 90, meaning: '“Good” cholesterol.', lowAdvice: 'Higher heart risk; activity and healthy fats may help.', highAdvice: 'Usually protective; interpret with full profile.' },
  { key: 'triglycerides', label: 'Triglycerides', patterns: ['triglyceride'], unit: 'mg/dL', low: 0, high: 150, meaning: 'Blood fat linked to diet and metabolism.', lowAdvice: 'Usually not concerning.', highAdvice: 'Reduce sugar/alcohol/refined carbs; consult doctor.', criticalHigh: 500 },
  { key: 'creatinine', label: 'Creatinine', patterns: ['creatinine'], unit: 'mg/dL', low: 0.6, high: 1.3, meaning: 'Kidney function marker.', lowAdvice: 'May be low muscle mass; usually reviewed clinically.', highAdvice: 'May indicate kidney stress; consult doctor.', criticalHigh: 3 },
  { key: 'urea', label: 'Urea / BUN', patterns: ['urea', 'bun', 'blood urea'], unit: 'mg/dL', low: 7, high: 20, meaning: 'Waste product related to kidney and hydration.', lowAdvice: 'Can occur with low protein or liver issues.', highAdvice: 'May indicate dehydration or kidney issues.' },
  { key: 'alt', label: 'ALT (SGPT)', patterns: ['alt', 'sgpt'], unit: 'U/L', low: 7, high: 56, meaning: 'Liver enzyme.', lowAdvice: 'Usually not concerning.', highAdvice: 'May indicate liver stress; avoid alcohol and consult doctor.', criticalHigh: 300 },
  { key: 'ast', label: 'AST (SGOT)', patterns: ['ast', 'sgot'], unit: 'U/L', low: 10, high: 40, meaning: 'Liver/muscle enzyme.', lowAdvice: 'Usually not concerning.', highAdvice: 'May indicate liver/muscle stress; consult doctor.', criticalHigh: 300 },
  { key: 'bilirubin', label: 'Bilirubin', patterns: ['bilirubin'], unit: 'mg/dL', low: 0.1, high: 1.2, meaning: 'Related to liver and red blood cell breakdown.', lowAdvice: 'Usually not concerning.', highAdvice: 'May cause jaundice; needs medical review.', criticalHigh: 3 },
  { key: 'iron', label: 'Iron', patterns: ['serum iron', 'iron'], unit: 'mcg/dL', low: 60, high: 170, meaning: 'Mineral needed for hemoglobin.', lowAdvice: 'May suggest iron deficiency.', highAdvice: 'May suggest overload; consult doctor.' },
  { key: 'ferritin', label: 'Ferritin', patterns: ['ferritin'], unit: 'ng/mL', low: 20, high: 250, meaning: 'Iron storage marker.', lowAdvice: 'May suggest low iron stores.', highAdvice: 'Can rise with inflammation or overload.' },
  { key: 'vitamin_d', label: 'Vitamin D', patterns: ['vitamin d', '25-oh', '25 hydroxy'], unit: 'ng/mL', low: 30, high: 100, meaning: 'Supports bones and immunity.', lowAdvice: 'Low vitamin D is common; sunlight/food/doctor advice may help.', highAdvice: 'Very high levels can be harmful; consult doctor.' },
  { key: 'vitamin_b12', label: 'Vitamin B12', patterns: ['vitamin b12', 'b12', 'cobalamin'], unit: 'pg/mL', low: 200, high: 900, meaning: 'Needed for nerves and blood cells.', lowAdvice: 'May cause tiredness/tingling; discuss supplements with doctor.', highAdvice: 'Usually reviewed with clinical context.' },
  { key: 'tsh', label: 'TSH', patterns: ['tsh', 'thyroid stimulating'], unit: 'uIU/mL', low: 0.4, high: 4.5, meaning: 'Thyroid function marker.', lowAdvice: 'May suggest overactive thyroid; consult doctor.', highAdvice: 'May suggest underactive thyroid; consult doctor.' },
];

function statusFor(value, low, high, criticalLow, criticalHigh) {
  if (value == null || !Number.isFinite(value)) return 'unknown';
  if (criticalLow != null && value <= criticalLow) return 'critical';
  if (criticalHigh != null && value >= criticalHigh) return 'critical';
  if (low != null && value < low) return 'low';
  if (high != null && value > high) return 'high';
  return 'normal';
}

function doctorForKey(key) {
  const map = {
    hemoglobin: 'General physician / Hematologist', rbc: 'Hematologist', wbc: 'General physician', platelets: 'Hematologist',
    hematocrit: 'Hematologist', mcv: 'Hematologist', mch: 'Hematologist', mchc: 'Hematologist',
    neutrophils: 'General physician', lymphocytes: 'General physician', eosinophils: 'General physician / Allergist',
    glucose: 'General physician / Diabetologist', hba1c: 'Diabetologist',
    cholesterol: 'General physician / Cardiologist', ldl: 'Cardiologist', hdl: 'Cardiologist', triglycerides: 'Cardiologist',
    creatinine: 'Nephrologist', urea: 'Nephrologist',
    alt: 'Gastroenterologist / Hepatologist', ast: 'Gastroenterologist / Hepatologist', bilirubin: 'Gastroenterologist',
    iron: 'General physician / Hematologist', ferritin: 'Hematologist', vitamin_d: 'General physician', vitamin_b12: 'General physician',
    tsh: 'Endocrinologist',
  };
  return map[key] || 'General physician';
}

export function analyzeReportText(text, profile = {}) {
  const lines = String(text || '').split('\n').map((line) => clean(line)).filter(Boolean);
  const rows = [];
  const seen = new Set();

  for (const line of lines) {
    const lower = line.toLowerCase();
    const def = REPORT_TESTS.find((d) => d.patterns.some((p) => lower.includes(p)));
    if (!def || seen.has(def.key)) continue;
    // Try to extract numeric value and range from the line
    const range = parseRange(line);
    // Remove the range substring before picking the value to avoid confusing range edges as result.
    let valueSource = line;
    if (range.low != null && range.high != null) {
      valueSource = valueSource.replace(/(-?\d+(?:\.\d+)?)\s*(?:-|to|\u2013|\u2014|\.\.)\s*(-?\d+(?:\.\d+)?)/i, ' ');
    }
    // also remove common name tokens like 25-OH
    valueSource = valueSource.replace(/\b25\s*-\s*oh\b/ig, ' ');
    const nums = (valueSource.match(/-?\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => Number.isFinite(n));
    let value = null;
    if (nums.length) {
      // Prefer a number that appears with a unit or decimal; else first number.
      const withUnit = valueSource.match(/(-?\d+(?:\.\d+)?)\s*(?:mg\/dl|g\/dl|mmol\/l|iu\/l|ng\/ml|pg\/ml|u\/l|mcg\/dl|%|fl|million\/ul|cells\/ul|\/ul|miu\/l|uiu\/ml)/i);
      value = withUnit ? Number(withUnit[1]) : nums[0];
    }
    if (value == null) continue;
    const refLow = range.low ?? def.low;
    const refHigh = range.high ?? def.high;
    const status = statusFor(value, refLow, refHigh, def.criticalLow, def.criticalHigh);
    const unitMatch = line.match(/(mg\/dl|g\/dl|mmol\/l|iu\/l|ng\/ml|pg\/ml|u\/l|mcg\/dl|%|fl|fL|million\/uL|cells\/uL|\/uL|mIU\/L|uIU\/mL)/i);
    const reference = (range.low != null && range.high != null) ? `${range.low} - ${range.high}` : `${def.low} - ${def.high}`;
    rows.push({
      key: def.key,
      test: def.label,
      result: String(value),
      value,
      unit: unitMatch ? unitMatch[1] : def.unit,
      reference,
      referenceSource: (range.low != null && range.high != null) ? 'report' : 'general',
      status,
      meaning: def.meaning,
      advice: status === 'low' ? def.lowAdvice : status === 'high' || status === 'critical' ? def.highAdvice : 'Within the reference range shown.',
      doctor: doctorForKey(def.key),
    });
    seen.add(def.key);
  }

  // Also keep generic rows the old parser would catch but we didn't map.
  for (const rawLine of lines) {
    const line = clean(rawLine);
    const generic = line.match(/^(.{2,60}?)[\s:.]+(-?\d+(?:\.\d+)?)\s*(mg\/dl|g\/dl|mmol\/l|iu\/l|ng\/ml|pg\/ml|u\/l|mcg\/dl|%|kg|cm|bpm|mmhg)?\s*(?:\[?\(?\s*(-?\d+(?:\.\d+)?)\s*(?:-|to|–|—)\s*(-?\d+(?:\.\d+)?)\s*\]?\)?)?/i);
    if (!generic) continue;
    const test = clean(generic[1]);
    if (rows.some((r) => norm(r.test).includes(norm(test)) || norm(test).includes(norm(r.test).split('(')[0].trim()))) continue;
    const value = Number(generic[2]);
    const low = generic[4] != null ? Number(generic[4]) : null;
    const high = generic[5] != null ? Number(generic[5]) : null;
    const status = statusFor(value, low, high, null, null);
    rows.push({ key: norm(test).slice(0,30), test: test.slice(0,60), result: generic[2], value, unit: clean(generic[3] || ''), reference: low!=null&&high!=null?`${low} - ${high}`:'', referenceSource: low!=null?'report':'unknown', status, meaning: 'Reported lab value. Compare with the report reference range.', advice: status==='normal'?'Within the reference range shown.':'Outside the shown reference range. Please discuss with a doctor.', doctor:'General physician' });
    if (rows.length >= 60) break;
  }

  const abnormal = rows.filter((r) => r.status === 'low' || r.status === 'high' || r.status === 'critical');
  const critical = rows.filter((r) => r.status === 'critical');
  return {
    rows: rows.slice(0, 60),
    abnormal,
    critical,
    summary: {
      total: rows.length,
      abnormal: abnormal.length,
      critical: critical.length,
      hasReportRanges: rows.some((r) => r.referenceSource === 'report'),
    },
  };
}

export function parseReportText(text) {
  // Backward-compatible shape for existing saved records: return rows array.
  return analyzeReportText(text).rows;
}

export function parseFoodText(text) {
  const lines = String(text || '').split('\n').map((line) => line.trim()).filter(Boolean);
  const joined = clean(text);
  const nameLine = lines.find((line) => line.length > 3 && !/^\d/.test(line) && !/ingredients?/i.test(line)) || '';

  const ingredientMatch = joined.match(/ingredients?\s*[:\-]?\s*([\s\S]{0,700}?)(?:nutrition|nutritional|allergen|contains|storage|best before|mfg|manufactured|net wt|$)/i);
  const ingredients = ingredientMatch ? clean(ingredientMatch[1]) : '';
  const allergenMatch = joined.match(/(?:allergen|contains)\s*[:\-]?\s*([\s\S]{0,220}?)(?:nutrition|ingredients|storage|best before|$)/i);
  const allergens = allergenMatch ? clean(allergenMatch[1]) : '';

  const findNumber = (patterns) => {
    for (const pattern of patterns) {
      const match = joined.match(pattern);
      if (match) return `${match[1]}${match[2] ? ` ${match[2]}` : ''}`.trim();
    }
    return '';
  };

  const nutrition = {
    calories: findNumber([/(?:energy|calories)[^\d]{0,20}(\d+(?:\.\d+)?)\s*(kcal|kj|cal)?/i]),
    protein: findNumber([/(?:protein)[^\d]{0,20}(\d+(?:\.\d+)?)\s*(g|gm)?/i]),
    carbs: findNumber([/(?:carbohydrate|carbs|total carbohydrate)[^\d]{0,25}(\d+(?:\.\d+)?)\s*(g|gm)?/i]),
    sugar: findNumber([/(?:total sugars?|sugars?)[^\d]{0,20}(\d+(?:\.\d+)?)\s*(g|gm)?/i]),
    fat: findNumber([/(?:total fat|fat)[^\d]{0,20}(\d+(?:\.\d+)?)\s*(g|gm)?/i]),
    saturatedFat: findNumber([/(?:saturated fat|sat\.?\s*fat)[^\d]{0,20}(\d+(?:\.\d+)?)\s*(g|gm)?/i]),
    transFat: findNumber([/(?:trans fat)[^\d]{0,20}(\d+(?:\.\d+)?)\s*(g|gm)?/i]),
    fibre: findNumber([/(?:dietary fibre|fiber|fibre)[^\d]{0,20}(\d+(?:\.\d+)?)\s*(g|gm)?/i]),
    sodium: findNumber([/(?:sodium|salt)[^\d]{0,20}(\d+(?:\.\d+)?)\s*(mg|g)?/i]),
    cholesterol: findNumber([/(?:cholesterol)[^\d]{0,20}(\d+(?:\.\d+)?)\s*(mg|g)?/i]),
  };

  const warnings = [];
  const sugar = toNumber(nutrition.sugar);
  const sodium = toNumber(nutrition.sodium);
  const satFat = toNumber(nutrition.saturatedFat);
  const transFat = toNumber(nutrition.transFat);
  const calories = toNumber(nutrition.calories);
  if (sugar != null && sugar >= 22.5) warnings.push('highSugar');
  if (sodium != null && sodium >= 600) warnings.push('highSodium');
  if (satFat != null && satFat >= 5) warnings.push('highSaturatedFat');
  if (transFat != null && transFat > 0) warnings.push('transFat');
  if (calories != null && calories >= 400) warnings.push('highCalories');

  return { name: clean(nameLine).slice(0, 90), ingredients, allergens, nutrition, warnings };
}

export function parsePrescriptionText(text) {
  const lines = String(text || '').split('\n').map((line) => clean(line)).filter(Boolean);
  const medicineHints = /\b(tab|tablet|cap|capsule|syrup|inj|injection|drops|mg|mcg|ml|susp|cream|ointment|gel|powder|inhaler|spray)\b/i;
  const freqHints = /\b(od|bd|tds|tid|qid|sos|stat|once|twice|thrice|daily|every|morning|afternoon|evening|night|hs|qhs|q\d+h|1-0-1|0-1-0|1-1-1)\b/i;
  const durationHints = /\b(\d+\s*(day|days|week|weeks|month|months)|for\s+\d+)\b/i;
  const instructionHints = /\b(before food|after food|with food|empty stomach|with water|avoid|review|follow up|if needed)\b/i;

  const medicines = [];
  const unclear = [];
  for (const line of lines) {
    if (!medicineHints.test(line) && !freqHints.test(line)) continue;
    const dose = (line.match(/(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|%))/ig) || []).join(', ');
    const freq = (line.match(freqHints) || [])[0] || '';
    const duration = (line.match(durationHints) || [])[0] || '';
    const instruction = (line.match(instructionHints) || [])[0] || '';
    // medicine name heuristic: before dose/frequency words
    let name = line
      .replace(/^\d+[\).\-]\s*/, '')
      .split(/\s+(?:\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|%)|\b(?:od|bd|tds|tid|qid|sos|once|twice|thrice|daily|every|morning|evening|night|1-0-1|0-1-0|1-1-1)\b)/i)[0]
      .trim();
    name = clean(name).slice(0, 80);
    const looksUnclear = name.length < 3 || /[�]/.test(name) || (name.replace(/[^a-zA-Z]/g, '').length < 3);
    const entry = { raw: line, name, strength: dose, frequency: freq, duration, instruction, form: (line.match(/\b(tablet|tab|capsule|cap|syrup|injection|inj|drops|cream|ointment|gel|powder|inhaler|spray)\b/i)||[])[0] || '' };
    if (looksUnclear) unclear.push(line); else medicines.push(entry);
  }

  const instructions = lines.filter((line) => instructionHints.test(line) && !medicineHints.test(line)).slice(0, 15);
  return { raw: text, medicines: medicines.slice(0, 20), unclear: unclear.slice(0, 10), instructions };
}

export function parseXrayText(text) {
  const cleaned = clean(text);
  const lines = String(text || '').split('\n').map((l) => clean(l)).filter(Boolean);
  const lower = cleaned.toLowerCase();
  const bodyParts = ['chest', 'lung', 'knee', 'hand', 'wrist', 'ankle', 'foot', 'spine', 'shoulder', 'hip', 'pelvis', 'skull', 'abdomen', 'dental', 'elbow', 'leg', 'arm'];
  const foundPart = bodyParts.find((p) => lower.includes(p)) || '';
  const normalHints = ['no acute', 'normal', 'unremarkable', 'clear', 'no fracture'];
  const abnormalHints = ['fracture', 'opacity', 'consolidation', 'effusion', 'pneumonia', 'dislocation', 'swelling', 'lesion', 'nodule', 'cardiomegaly'];
  const findings = lines.filter((l) => abnormalHints.some((h) => l.toLowerCase().includes(h)) || normalHints.some((h) => l.toLowerCase().includes(h))).slice(0, 10);
  const mentionsNormal = normalHints.some((h) => lower.includes(h));
  const mentionsAbnormal = abnormalHints.some((h) => lower.includes(h));
  return { bodyPart: foundPart, findings, mentionsNormal, mentionsAbnormal, raw: cleaned };
}


export function parseMedicineText(text) {
  const raw = String(text || '');
  const joined = clean(raw);
  const lines = raw.split('\n').map((l) => clean(l)).filter(Boolean);
  const name = lines.find((l) => l.length > 2 && !/^(batch|mfg|exp|mrp|rs\.?|price|net|qty|dose|dosage)/i.test(l)) || '';
  const genericMatch = joined.match(/(?:composition|each\s+(?:tablet|capsule|ml|5ml|tube|spray)\s+contains?|contains?|active\s+ingredient(?:s)?|generic)\s*[:\-]?\s*([^\.\n]{3,180})/i);
  const strength = (joined.match(/(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|%|w\/w|w\/v|v\/v)(?:\s*\/\s*\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml))?)/i) || [])[1] || '';
  const form = (joined.match(/\b(tablet|tab|capsule|cap|syrup|suspension|injection|inj|drops|drop|cream|ointment|gel|powder|inhaler|spray|solution|lotion)\b/i) || [])[1] || '';
  const expiry = (joined.match(/(?:exp(?:iry)?(?:\s*date)?|use before)\s*[:\-]?\s*([0-9]{1,2}[\/-][0-9]{2,4}|[A-Za-z]{3,9}\s*[0-9]{2,4}|[0-9]{2,4}[\/-][0-9]{1,2})/i) || [])[1] || '';
  const mfg = (joined.match(/(?:mfg(?:\.?\s*date)?|manufactured(?:\s*on)?)\s*[:\-]?\s*([0-9]{1,2}[\/-][0-9]{2,4}|[A-Za-z]{3,9}\s*[0-9]{2,4}|[0-9]{2,4}[\/-][0-9]{1,2})/i) || [])[1] || '';
  const storage = (joined.match(/(?:storage|store)\s*[:\-]?\s*([^\.\n]{5,140})/i) || [])[1] || '';
  const warningsMatch = joined.match(/(?:warning|caution|precaution|keep out of reach|do not|consult)\s*[:\-]?\s*([^\.\n]{5,220})/i);
  const schedule = (joined.match(/\b(schedule\s*[hHxX]|prescription\s+drug|rx\s+only)\b/i) || [])[1] || '';
  const allergyHints = (joined.match(/(?:allergen|contains|lactose|peanut|soy|gluten|sulphite|sulfite)\s*[:\-]?\s*([^\.\n]{3,120})/i) || [])[1] || '';
  const purpose = (joined.match(/(?:used for|indications?|relief of|treats?)\s*[:\-]?\s*([^\.\n]{5,200})/i) || [])[1] || '';
  return { name: clean(name).slice(0, 100), generic: clean(genericMatch?.[1] || ''), strength, form, expiry: clean(expiry), mfg: clean(mfg), storage: clean(storage), warningText: clean(warningsMatch?.[1] || ''), schedule, allergens: clean(allergyHints), purpose: clean(purpose), raw: joined };
}



