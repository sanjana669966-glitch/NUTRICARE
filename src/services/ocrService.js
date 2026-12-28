/**
 * Browser-side OCR. Workers and PDF tooling are loaded lazily so the rest of
 * the application stays fast. Text output is always treated as unverified.
 * No missing value is ever invented: if a label/report is unclear, the result
 * leaves that field empty and asks the user for a clearer image.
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

function findRangeMatch(text, bracketedOnly = false) {
  const s = String(text || '');
  const m = bracketedOnly
    ? s.match(/[\(\[\{]\s*(-?\d+(?:\.\d+)?)\s*(?:-|to|–|—|\.\.)\s*(-?\d+(?:\.\d+)?)[\)\]\}]/i)
    : s.match(/(-?\d+(?:\.\d+)?)\s*(?:-|to|–|—|\.\.)\s*(-?\d+(?:\.\d+)?)/i);
  if (!m) return null;
  const low = Number(m[1]);
  const high = Number(m[2]);
  if (!Number.isFinite(low) || !Number.isFinite(high) || high < low) return null;
  return { low, high, raw: m[0], index: m.index };
}

function parseRange(text) {
  // A parenthesised/bracketed range is the printed reference range; otherwise the first range is used.
  const found = findRangeMatch(text, true) || findRangeMatch(text, false);
  return found ? { low: found.low, high: found.high } : { low: null, high: null };
}

// Common adult fallback ranges (general guidance only). A printed report range is always preferred.
// section 'urine' entries are only considered in urine/urinalysis context to avoid blood ranges on urine values.
const REPORT_TESTS = [
  // Blood / general chemistry
  { key: 'hemoglobin', label: 'Hemoglobin (Hb)', patterns: ['hemoglobin', 'haemoglobin', 'hb'], unit: 'g/dL', low: 12, high: 16, meaning: 'Carries oxygen in blood.', lowAdvice: 'May suggest anemia/low iron; eat iron-rich foods and consult a doctor.', highAdvice: 'Can happen with dehydration or other causes; confirm with a doctor.' },
  { key: 'rbc', label: 'RBC Count', patterns: ['rbc', 'red blood cell'], unit: 'million/uL', low: 4.0, high: 5.5, meaning: 'Red blood cells carry oxygen.', lowAdvice: 'May relate to anemia, blood loss, or nutrition gaps.', highAdvice: 'May relate to dehydration or other conditions; needs clinical review.' },
  { key: 'wbc', label: 'WBC Count', patterns: ['wbc', 'white blood cell', 'total leucocyte', 'tlc'], unit: 'cells/uL', low: 4000, high: 11000, meaning: 'White blood cells help fight infection.', lowAdvice: 'Low immunity risk; avoid infections and consult doctor.', highAdvice: 'May indicate infection/inflammation; get medical advice.', criticalHigh: 30000, criticalLow: 2000 },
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
  { key: 'ldl', label: 'LDL Cholesterol', patterns: ['ldl'], unit: 'mg/dL', low: 0, high: 100, meaning: '"Bad" cholesterol.', lowAdvice: 'Usually not concerning.', highAdvice: 'Heart risk may increase; lifestyle changes and doctor review help.', criticalHigh: 190 },
  { key: 'hdl', label: 'HDL Cholesterol', patterns: ['hdl'], unit: 'mg/dL', low: 40, high: 90, meaning: '"Good" cholesterol.', lowAdvice: 'Higher heart risk; activity and healthy fats may help.', highAdvice: 'Usually protective; interpret with full profile.' },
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

  // Urine routine (numeric)
  { key: 'urine_specific_gravity', section: 'urine', label: 'Specific Gravity (Urine)', patterns: ['specific gravity', 'sp. gravity', 'sp gravity'], unit: '', low: 1.005, high: 1.030, meaning: 'Concentration of the urine sample.', lowAdvice: 'May be seen with high fluid intake; interpret with hydration and report notes.', highAdvice: 'May be seen with dehydration or sugars in urine; confirm with doctor.' },
  { key: 'urine_ph', section: 'urine', label: 'Urine pH', patterns: ['urine ph', 'ph of urine', '\\bph\\b'], unit: '', low: 4.5, high: 8.0, meaning: 'Acidity/alkalinity of urine.', lowAdvice: 'Can relate to diet or acidosis; review with doctor.', highAdvice: 'Can relate to diet or infection; review with doctor.' },
  { key: 'urine_wbc', section: 'urine', label: 'Urine WBC (Pus cells)', patterns: ['pus cells', 'urine wbc', 'wbc urine', 'urine leucocyte', 'leucocytes urine'], unit: '/hpf', low: 0, high: 10, meaning: 'White blood cells seen in urine.', lowAdvice: 'Usually not a concern.', highAdvice: 'May suggest urinary infection/inflammation; consult doctor.' },
  { key: 'urine_rbc', section: 'urine', label: 'Urine RBC (Red cells)', patterns: ['urine rbc', 'rbc urine', 'red cells urine'], unit: '/hpf', low: 0, high: 5, meaning: 'Red blood cells seen in urine.', lowAdvice: 'Usually not a concern.', highAdvice: 'May need medical review; discuss with a doctor.' },
  { key: 'urine_epithelial', section: 'urine', label: 'Epithelial Cells (Urine)', patterns: ['epithelial cell'], unit: '/hpf', low: 0, high: 5, meaning: 'Lining cells from the urinary tract.', lowAdvice: 'Usually not a concern.', highAdvice: 'May reflect sample contamination or irritation; review with doctor.' },
  { key: 'urine_casts', section: 'urine', label: 'Casts (Urine)', patterns: ['casts'], unit: '/hpf', low: 0, high: 1, meaning: 'Tiny tube-shaped particles in urine.', lowAdvice: 'Usually not a concern.', highAdvice: 'May need medical review; discuss with a doctor.' },
  { key: 'urine_protein', section: 'urine', label: 'Urine Protein / Albumin', patterns: ['urine protein', 'protein urine', 'urine albumin', 'microalbumin', 'albuminuria'], unit: 'mg/dL', low: 0, high: 15, meaning: 'Protein present in urine.', lowAdvice: 'Within the shown general range.', highAdvice: 'May indicate kidney stress; confirm with a doctor.' },
  { key: 'urine_glucose', section: 'urine', label: 'Urine Glucose / Sugar', patterns: ['urine glucose', 'urine sugar', 'glycosuria', 'glucosuria'], unit: 'mg/dL', low: 0, high: 15, meaning: 'Sugar present in urine.', lowAdvice: 'Within the shown general range.', highAdvice: 'Can be linked to high blood sugar; confirm with a doctor.' },
  { key: 'urine_urobilinogen', section: 'urine', label: 'Urobilinogen (Urine)', patterns: ['urobilinogen'], unit: 'EU/dL', low: 0.1, high: 1.0, meaning: 'Byproduct of red cell breakdown.', lowAdvice: 'Usually not concerning.', highAdvice: 'May relate to liver or blood conditions; review with doctor.' },
];

// Urine dipstick / microscopy text markers (negative / trace / positive).
const URINE_TEXT_TESTS = [
  { key: 'urine_protein_text', label: 'Urine Protein', patterns: ['protein', 'albumin'], reference: 'Negative', highAdvice: 'Protein in urine can need medical review; confirm with a doctor.' },
  { key: 'urine_glucose_text', label: 'Urine Glucose', patterns: ['glucose', 'sugar'], reference: 'Negative', highAdvice: 'Sugar in urine can relate to high blood sugar; confirm with a doctor.' },
  { key: 'urine_ketones', label: 'Urine Ketones', patterns: ['ketone'], reference: 'Negative', highAdvice: 'Ketones can occur with fasting, vomiting or diabetes; seek medical advice.' },
  { key: 'urine_bilirubin', label: 'Urine Bilirubin', patterns: ['bilirubin'], reference: 'Negative', highAdvice: 'May relate to liver/biliary issues; consult a doctor.' },
  { key: 'urine_blood', label: 'Urine Blood', patterns: ['occult blood', 'blood'], reference: 'Negative', highAdvice: 'Blood in urine needs medical review; consult a doctor.' },
  { key: 'urine_nitrite', label: 'Urine Nitrite', patterns: ['nitrite'], reference: 'Negative', highAdvice: 'May suggest bacterial urinary infection; consult a doctor.' },
  { key: 'urine_leukocyte_esterase', label: 'Leukocyte Esterase', patterns: ['leukocyte esterase', 'leucocyte esterase'], reference: 'Negative', highAdvice: 'May suggest urinary infection/inflammation; consult a doctor.' },
  { key: 'urine_urobilinogen_text', label: 'Urobilinogen', patterns: ['urobilinogen'], reference: 'Normal / negative', highAdvice: 'May need clinical review; discuss with a doctor.' },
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
    urine_specific_gravity: 'General physician / Nephrologist', urine_ph: 'General physician / Nephrologist',
    urine_wbc: 'General physician / Urologist', urine_rbc: 'General physician / Urologist',
    urine_epithelial: 'General physician', urine_casts: 'Nephrologist',
    urine_protein: 'Nephrologist', urine_protein_text: 'Nephrologist',
    urine_glucose: 'General physician / Diabetologist', urine_glucose_text: 'General physician / Diabetologist',
    urine_ketones: 'General physician / Diabetologist', urine_bilirubin: 'Gastroenterologist',
    urine_blood: 'General physician / Urologist', urine_nitrite: 'General physician / Urologist',
    urine_leukocyte_esterase: 'General physician / Urologist',
    urine_urobilinogen: 'Gastroenterologist', urine_urobilinogen_text: 'Gastroenterologist',
  };
  return map[key] || 'General physician';
}

const UNIT_PATTERN = '(?:mg\\/dl|g\\/dl|mmol\\/l|iu\\/l|ng\\/ml|pg\\/ml|u\\/l|mcg\\/dl|eu\\/dl|%|fl|million\\/ul|cells\\/ul|\\/ul|\\/hpf|\\/hp|\\/ml|miu\\/l|uiu\\/ml|mmol\\/mol)';

function extractReportValue(valueSource, def) {
  let src = valueSource;
  // Remove the test name tokens so digits inside names (B12, D3, 25-OH, HbA1c) are not read as the result.
  for (const pattern of def.patterns) {
    try {
      src = src.replace(new RegExp(pattern, 'ig'), ' ');
    } catch {}
  }
  src = src.replace(/\b25\s*-\s*oh\b/ig, ' ');
  const withUnit = src.match(new RegExp(`(-?\\d+(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})`, 'i'));
  if (withUnit) return Number(withUnit[1]);
  const nums = (src.match(/-?\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => Number.isFinite(n));
  return nums.length ? nums[0] : null;
}

export function analyzeReportText(text, profile = {}) {
  const lines = String(text || '').split('\n').map((line) => clean(line)).filter(Boolean);
  const rows = [];
  const seen = new Set();
  let section = 'blood';

  for (const rawLine of lines) {
    const line = clean(rawLine);
    const lower = line.toLowerCase();

    // Detect report sections so urine results are never checked against blood ranges.
    if (/^\s*(?:urine|urinalysis|urine\s+routine|urine\s+r\/?m|urine\s+examination)\b/.test(lower)) {
      section = 'urine';
    } else if (/^\s*(?:blood|cbc|complete\s+blood|hematology|haematology|biochemistry|serology|lipid\s+profile|thyroid|liver\s+function|kidney\s+function|blood\s+sugar)\b/.test(lower)) {
      section = 'blood';
    }
    const lineIsUrine = section === 'urine' || /\burine\b|urinalysis|\/hpf|\/hp\b/.test(lower);
    const context = lineIsUrine ? 'urine' : 'blood';

    const candidates = REPORT_TESTS.filter((d) => (d.section || 'blood') === context);
    const def = candidates.find((d) => d.patterns.some((p) => new RegExp(p, 'i').test(lower)));

    if (def && !seen.has(def.key)) {
      const bracket = findRangeMatch(line, true);
      const plain = findRangeMatch(line, false);
      // When a line reports a range result plus a bracketed reference range
      // (e.g. "Pus Cells 12-15 /hpf (0-5)"), keep them distinct.
      const resultRange = plain && bracket && plain.index < bracket.index ? plain : null;
      const refRange = bracket || (resultRange ? null : plain);
      let valueSource = line;
      if (refRange) valueSource = valueSource.replace(refRange.raw, ' ');
      if (resultRange) valueSource = valueSource.replace(resultRange.raw, ' ');
      const value = resultRange ? null : extractReportValue(valueSource, def);
      const resultText = resultRange ? resultRange.raw.trim() : (value != null ? String(value) : '');
      if (resultText) {
        const refLow = refRange ? refRange.low : def.low;
        const refHigh = refRange ? refRange.high : def.high;
        const status = resultRange
          ? (resultRange.low > refHigh ? 'high' : resultRange.high < refLow ? 'low' : statusFor((resultRange.low + resultRange.high) / 2, refLow, refHigh, def.criticalLow, def.criticalHigh))
          : statusFor(value, refLow, refHigh, def.criticalLow, def.criticalHigh);
        const unitMatch = line.match(new RegExp(UNIT_PATTERN, 'i'));
        const reference = refRange ? `${refRange.low} - ${refRange.high}` : `${def.low} - ${def.high}`;
        rows.push({
          key: def.key,
          section: context,
          test: def.label,
          result: resultText,
          value,
          unit: unitMatch ? unitMatch[1] : def.unit,
          reference,
          referenceSource: refRange ? 'report' : 'general',
          status,
          meaning: def.meaning,
          advice: status === 'low' ? def.lowAdvice : status === 'high' || status === 'critical' ? def.highAdvice : 'Within the reference range shown.',
          doctor: doctorForKey(def.key),
        });
        seen.add(def.key);
        continue;
      }
    }

    // Urine dipstick text results (Negative / Trace / Positive).
    if (context === 'urine') {
      const textDef = URINE_TEXT_TESTS.find((d) => d.patterns.some((p) => new RegExp(`\\b${p}\\b`, 'i').test(lower)));
      if (textDef && !seen.has(textDef.key)) {
        const tm = lower.match(/\b(negative|nil|absent|not\s+detected|normal|trace|positive|present)\b|\+{1,4}/);
        if (tm) {
          const word = tm[0];
          const isNormal = ['negative', 'nil', 'absent', 'not detected', 'normal'].includes(word);
          const status = isNormal ? 'normal' : 'high';
          rows.push({
            key: textDef.key,
            section: 'urine',
            test: textDef.label,
            result: word.toUpperCase() === word ? word : clean(word),
            value: null,
            unit: '',
            reference: textDef.reference,
            referenceSource: 'general',
            status,
            meaning: 'Urine dipstick / microscopy finding as printed on the report.',
            advice: isNormal ? 'Within the general negative/normal range shown.' : textDef.highAdvice,
            doctor: doctorForKey(textDef.key),
          });
          seen.add(textDef.key);
          continue;
        }
      }
    }

    // Generic numeric row handling for other blood, urine and lab report lines.
    const bracket = findRangeMatch(line, true);
    const plain = findRangeMatch(line, false);
    const resultRange = plain && bracket && plain.index < bracket.index ? plain : null;
    const refRange = bracket || (resultRange ? null : plain);
    let valueSource = line;
    if (refRange) valueSource = valueSource.replace(refRange.raw, ' ');
    if (resultRange) valueSource = valueSource.replace(resultRange.raw, ' ');
    const generic = valueSource.match(/^(.{2,60}?)[\s:.]+(-?\d+(?:\.\d+)?)\s*([a-z%\/µμ0-9-]{0,18})?/i);
    if (!generic && !resultRange) continue;
    const test = clean((generic?.[1] || line.split(/\s{2,}|:/)[0] || '').replace(/^(?:sl\.?\s*no\.?|s\.?no\.?|test|parameter|investigation)\s*/i, ''));
    if (test.length < 2 || /^(?:test|result|unit|reference|normal|range|page|date)$/i.test(test)) continue;
    if (rows.some((r) => norm(r.test).includes(norm(test)) || norm(test).includes(norm(r.test).split('(')[0].trim()))) continue;
    const value = resultRange ? null : Number(generic[2]);
    const low = refRange ? refRange.low : null;
    const high = refRange ? refRange.high : null;
    const status = resultRange
      ? (low != null && resultRange.low > high ? 'high' : high != null && resultRange.high < low ? 'low' : statusFor((resultRange.low + resultRange.high) / 2, low, high, null, null))
      : statusFor(value, low, high, null, null);
    rows.push({
      key: norm(test).slice(0, 30),
      section: context,
      test: test.slice(0, 60),
      result: resultRange ? resultRange.raw.trim() : generic[2],
      value,
      unit: clean(generic?.[3] || ''),
      reference: low != null && high != null ? `${low} - ${high}` : '',
      referenceSource: low != null ? 'report' : 'unknown',
      status,
      meaning: 'Reported lab value. Compare with the report reference range.',
      advice: status === 'normal' ? 'Within the reference range shown.' : status === 'unknown' ? 'No readable reference range; compare with your original report.' : 'Outside the shown reference range. Please discuss with a doctor.',
      doctor: 'General physician',
    });
  }

  const abnormal = rows.filter((r) => r.status === 'low' || r.status === 'high' || r.status === 'critical');
  const critical = rows.filter((r) => r.status === 'critical');
  const hasUrine = rows.some((r) => r.section === 'urine');
  const hasBlood = rows.some((r) => r.section === 'blood');
  const category = hasUrine && hasBlood ? 'mixed' : hasUrine ? 'urine' : hasBlood ? 'blood' : 'other';
  return {
    rows: rows.slice(0, 60),
    abnormal,
    critical,
    category,
    summary: {
      total: rows.length,
      abnormal: abnormal.length,
      critical: critical.length,
      hasReportRanges: rows.some((r) => r.referenceSource === 'report'),
      category,
    },
  };
}

export function parseReportText(text) {
  // Backward-compatible shape for existing saved records: return rows array.
  return analyzeReportText(text).rows;
}

// Additives/preservatives recognised only when actually printed on the label.
const ADDITIVE_TERMS = [
  'sodium benzoate', 'potassium sorbate', 'sorbic acid', 'benzoic acid', 'calcium propionate',
  'sodium propionate', 'sodium metabisulphite', 'sodium metabisulfite', 'potassium metabisulphite',
  'potassium metabisulfite', 'sulphites', 'sulfites', 'bha', 'bht', 'tbhq',
  'monosodium glutamate', 'artificial colour', 'artificial color', 'artificial flavour', 'artificial flavor',
  'natural flavour', 'natural flavor', 'preservative', 'emulsifier', 'stabilizer', 'stabiliser',
  'thickener', 'anticaking agent', 'anti-caking agent', 'sucralose', 'aspartame',
  'acesulfame potassium', 'acesulfame k', 'saccharin', 'sodium saccharin', 'steviol glycoside',
  'xanthan gum', 'guar gum', 'gum arabic', 'carrageenan', 'carboxymethyl cellulose',
  'modified starch', 'lecithin', 'sodium citrate', 'potassium citrate', 'citric acid',
  'ascorbic acid', 'tartaric acid', 'phosphoric acid', 'sodium bicarbonate',
  'sodium nitrite', 'sodium nitrate', 'potassium nitrate', 'caramel colour', 'caramel color',
  'high fructose corn syrup', 'glucose syrup',
];

const ALLERGEN_TERMS = [
  'milk', 'lactose', 'dairy', 'whey', 'casein', 'egg', 'peanut', 'tree nuts', 'almond',
  'cashew', 'walnut', 'hazelnut', 'pistachio', 'soy', 'soya', 'wheat', 'gluten', 'barley',
  'rye', 'oats', 'sesame', 'fish', 'shellfish', 'prawn', 'shrimp', 'crab', 'sulphite',
  'sulfite', 'mustard', 'celery', 'lupin', 'mollusc',
];

function findLabelTerms(text, terms) {
  const lower = norm(text);
  const found = [];
  for (const term of terms) {
    const re = new RegExp(`(^|[^a-z0-9])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`, 'i');
    if (re.test(lower) && !found.includes(term)) found.push(term);
  }
  return found;
}

function getNutritionBasis(joined) {
  const m = joined.match(/per\s+(?:100\s*(?:g|ml)|serving(?:\s*\(?\s*\d+(?:\.\d+)?\s*(?:g|ml)\s*\)?)?|pack(?:age|et)?(?:\s*\(?\s*\d+(?:\.\d+)?\s*(?:g|ml)\s*\)?)?|\d+(?:\.\d+)?\s*(?:g|ml))/i);
  return m ? clean(m[0]) : '';
}

export function parseFoodText(text) {
  const raw = String(text || '');
  const lines = raw.split('\n').map((line) => clean(line)).filter(Boolean);
  const joined = clean(raw);
  const lower = norm(raw);

  const titleLines = [];
  for (const line of lines) {
    if (/^\d/.test(line) || /^(?:brand|ingredients?|nutrition|allergen|contains|may contain|storage|store|best before|use by|exp|mfg|manufactur|net\s*wt|mrp|price|batch|lot|barcode|packed|customer|mfd)/i.test(line)) {
      if (/^(?:ingredients?|nutrition|allergen|storage|best before|use by|exp|mfg)/i.test(line)) break;
      continue;
    }
    if (line.length > 2 && line.length <= 90) titleLines.push(line);
    if (titleLines.length >= 2) break;
  }

  const explicitBrand = joined.match(/\b(?:brand|manufactured\s+by|mfr\.?|marketed\s+by)\s*[:\-]\s*([^\n]{2,80}?)(?=\s+(?:ingredients?|nutrition|allergen|storage|best before|mfg)|\s*$)/i);
  let brand = explicitBrand ? clean(explicitBrand[1]) : '';
  let name = titleLines.join(' — ').slice(0, 110);
  if (!brand && titleLines.length === 2 && titleLines[0].split(/\s+/).length <= 3) {
    brand = titleLines[0];
    name = titleLines[1];
  }

  const stopRe = /(?:nutrition(?:al)?(?:\s+(?:information|facts|values))?|allergens?|contains|may\s+contain|storage|store\s+|best\s+before|use\s+by|exp(?:iry)?|mfg|manufactur|net\s+wt|ingredients?\s*[:\-])/i;
  let ingredients = '';
  const ingLineIndex = lines.findIndex((line) => /^ingredients?\b/i.test(line));
  if (ingLineIndex >= 0) {
    const parts = [lines[ingLineIndex].replace(/^ingredients?\s*[:\-]?\s*/i, '')];
    for (let i = ingLineIndex + 1; i < lines.length && parts.length < 8; i += 1) {
      if (stopRe.test(lines[i])) break;
      parts.push(lines[i]);
    }
    ingredients = clean(parts.join(' ')).slice(0, 900);
  } else {
    const m = joined.match(/ingredients?\s*[:\-]?\s*([\s\S]{0,700}?)(?=\b(?:nutrition|allergen|contains|storage|best before|mfg|manufactured|net wt)\b|$)/i);
    ingredients = m ? clean(m[1]).slice(0, 900) : '';
  }

  const allergenLabelMatch = joined.match(/\b(?:allergens?|contains)\s*[:\-]\s*([^\n]{3,220}?)(?=\b(?:nutrition|ingredients?|storage|best before|mfg|may contain)\b|$)/i);
  const mayContainMatch = joined.match(/\bmay\s+contain\s*[:\-]?\s*([^\n.]{3,160})/i);
  const allergenSource = [allergenLabelMatch?.[1] || '', ingredients].filter(Boolean).join(' ');
  const allergens = findLabelTerms(allergenSource, ALLERGEN_TERMS);
  const mayContain = mayContainMatch ? findLabelTerms(mayContainMatch[1], ALLERGEN_TERMS) : [];
  const allergenText = [allergenLabelMatch ? clean(allergenLabelMatch[1]) : '', mayContainMatch ? `May contain: ${clean(mayContainMatch[1])}` : ''].filter(Boolean).join(' | ');

  const additives = findLabelTerms(ingredients || joined, ADDITIVE_TERMS);
  const nutritionBasis = getNutritionBasis(joined);

  const findNumber = (patterns) => {
    for (const pattern of patterns) {
      const match = joined.match(pattern);
      if (match) {
        const value = String(match[1]).replace(',', '.');
        const unit = match[2] ? ` ${clean(match[2])}` : '';
        return `${value}${unit}`.trim();
      }
    }
    return '';
  };

  const nutrition = {
    calories: findNumber([/(?:energy|calories?)\s*(?:from\s+fat)?[^\d]{0,20}(\d+(?:[.,]\d+)?)\s*(kcal|kj|cal)?/i]),
    protein: findNumber([/(?:protein)[^\d]{0,20}(\d+(?:[.,]\d+)?)\s*(g|gm)?/i]),
    carbs: findNumber([/(?:total\s+carbohydrate|carbohydrate|carbs|total\s+carbs)[^\d]{0,25}(\d+(?:[.,]\d+)?)\s*(g|gm)?/i]),
    sugar: findNumber([/(?:total\s+sugars?|sugars?)[^\d]{0,20}(\d+(?:[.,]\d+)?)\s*(g|gm)?/i]),
    addedSugar: findNumber([/(?:added\s+sugars?)[^\d]{0,20}(\d+(?:[.,]\d+)?)\s*(g|gm)?/i]),
    fat: findNumber([/(?:total\s+fat|fat)[^\d]{0,20}(\d+(?:[.,]\d+)?)\s*(g|gm)?/i]),
    saturatedFat: findNumber([/(?:saturated\s+fat|sat\.?\s*fat)[^\d]{0,20}(\d+(?:[.,]\d+)?)\s*(g|gm)?/i]),
    transFat: findNumber([/(?:trans\s+fat)[^\d]{0,20}(\d+(?:[.,]\d+)?)\s*(g|gm)?/i]),
    fibre: findNumber([/(?:dietary\s+fibre|dietary\s+fiber|fiber|fibre)[^\d]{0,20}(\d+(?:[.,]\d+)?)\s*(g|gm)?/i]),
    sodium: findNumber([/(?:sodium)[^\d]{0,20}(\d+(?:[.,]\d+)?)\s*(mg|g)?/i]),
    salt: findNumber([/(?:salt)[^\d]{0,20}(\d+(?:[.,]\d+)?)\s*(g|gm|mg)?/i]),
    cholesterol: findNumber([/(?:cholesterol)[^\d]{0,20}(\d+(?:[.,]\d+)?)\s*(mg|g)?/i]),
  };

  const expiry = (() => {
    const m = joined.match(/\b(?:best\s+before|use\s+by|exp(?:iry)?(?:\s*date)?|use\s+before)\s*[:\-]?\s*([0-9]{1,2}[\/-][0-9]{2,4}|[A-Za-z]{3,9}\s*[-/ ]?\s*[0-9]{2,4}|[0-9]{4}[\/-][0-9]{1,2}(?:[\/-][0-9]{1,2})?)/i);
    return m ? clean(m[1]) : '';
  })();
  const storage = (() => {
    const m = joined.match(/\b(?:storage|store\s+in|store\s+below|store\s+at|keep\s+in)\s*[:\-]?\s*([^\n.]{5,160})/i);
    return m ? clean(m[1]) : '';
  })();

  const sugar = toNumber(nutrition.sugar);
  const addedSugar = toNumber(nutrition.addedSugar);
  const sodium = toNumber(nutrition.sodium);
  const salt = toNumber(nutrition.salt);
  const satFat = toNumber(nutrition.saturatedFat);
  const transFat = toNumber(nutrition.transFat);
  const calories = toNumber(nutrition.calories);

  // Thresholds are screening cues for the printed basis (per 100 g/ml or per serving/pack), never diagnoses.
  const warnings = [];
  const cautionIngredients = [];
  if ((sugar != null && sugar >= 22.5) || (addedSugar != null && addedSugar >= 10)) {
    warnings.push('highSugar');
    cautionIngredients.push({ item: nutrition.sugar || nutrition.addedSugar, reason: 'High sugar value printed on the label.' });
  }
  if ((sodium != null && sodium >= 600) || (salt != null && salt >= 1.5)) {
    warnings.push('highSodium');
    cautionIngredients.push({ item: nutrition.sodium || nutrition.salt, reason: 'High sodium/salt value printed on the label.' });
  }
  if (satFat != null && satFat >= 5) {
    warnings.push('highSaturatedFat');
    cautionIngredients.push({ item: nutrition.saturatedFat, reason: 'High saturated fat value printed on the label.' });
  }
  if (transFat != null && transFat > 0) {
    warnings.push('transFat');
    cautionIngredients.push({ item: nutrition.transFat, reason: 'Trans fat printed on the label.' });
  }
  if (calories != null && calories >= 400) {
    warnings.push('highCalories');
    cautionIngredients.push({ item: nutrition.calories, reason: 'High energy value printed on the label.' });
  }
  for (const additive of additives) {
    cautionIngredients.push({ item: additive, reason: 'Additive/preservative listed in the ingredients.' });
  }
  for (const allergen of allergens) {
    cautionIngredients.push({ item: allergen, reason: 'Declared or listed allergen.' });
  }

  const hasNutrition = Object.values(nutrition).some((v) => v);
  const suitability = !hasNutrition && !ingredients ? '' :
    (warnings.includes('transFat') || warnings.length >= 3 ? 'notIdealFrequent' :
      warnings.length >= 1 || additives.length >= 4 ? 'occasionalUse' : 'suitableRegular');

  const healthierAlternatives = [];
  if (warnings.includes('highSugar')) healthierAlternatives.push('Compare with an unsweetened or lower-sugar option of the same product.');
  if (warnings.includes('highSodium')) healthierAlternatives.push('Look for a lower-sodium/lower-salt version when available.');
  if (warnings.includes('highSaturatedFat') || warnings.includes('transFat')) healthierAlternatives.push('Choose an option with less saturated/trans fat (for example, baked instead of fried).');
  if (additives.length > 0) healthierAlternatives.push('Compare with a product that has a shorter ingredient list.');
  if (healthierAlternatives.length === 0 && hasNutrition) healthierAlternatives.push('Compare labels of similar products for less added sugar, salt and saturated fat.');

  const hasAny = Boolean(name || brand || ingredients || hasNutrition || allergenText);
  return {
    name,
    brand,
    ingredients,
    nutrition,
    nutritionBasis,
    additives,
    allergens,
    allergenText,
    mayContain,
    expiry,
    storage,
    warnings,
    cautionIngredients: cautionIngredients.slice(0, 20),
    suitability,
    healthierAlternatives,
    isUnclear: !hasAny,
  };
}

// X-ray type identification uses only printed film markers / written report text.
// Image findings are NEVER inferred from OCR; they require vision analysis in api/scan.js.
const XRAY_TYPE_PATTERNS = [
  { id: 'dental', label: 'Dental X-ray', bodyPart: 'Teeth / jaw', patterns: ['dental', 'panoramic', 'bitewing', 'periapical', 'intraoral', 'opp view', 'tooth', 'teeth'] },
  { id: 'chest', label: 'Chest X-ray', bodyPart: 'Chest / lungs', patterns: ['chest', 'thorax', 'lung field', 'chest pa', 'chest ap'] },
  { id: 'wrist', label: 'Wrist X-ray', bodyPart: 'Wrist', patterns: ['wrist', 'carpal', 'scaphoid', 'lunate'] },
  { id: 'hand', label: 'Hand X-ray', bodyPart: 'Hand / fingers', patterns: ['hand', 'finger', 'phalanx', 'metacarpal', 'thumb'] },
  { id: 'knee', label: 'Knee X-ray', bodyPart: 'Knee', patterns: ['knee', 'patella', 'femorotibial'] },
  { id: 'foot', label: 'Foot X-ray', bodyPart: 'Foot / ankle', patterns: ['foot', 'toe', 'metatarsal', 'calcaneus', 'heel', 'ankle'] },
  { id: 'shoulder', label: 'Shoulder X-ray', bodyPart: 'Shoulder', patterns: ['shoulder', 'clavicle', 'scapula', 'glenoid', 'acromion'] },
  { id: 'neck', label: 'Neck X-ray', bodyPart: 'Neck / cervical spine', patterns: ['neck', 'cervical spine', 'c-spine', 'c spine'] },
  { id: 'spine', label: 'Spine X-ray', bodyPart: 'Spine / vertebrae', patterns: ['spine', 'spinal', 'vertebra', 'lumbar', 'thoracic', 'sacrum', 'l-s spine', 'dorsal spine'] },
  { id: 'pelvis', label: 'Pelvis X-ray', bodyPart: 'Pelvis / hip', patterns: ['pelvis', 'pelvic', 'hip joint', 'acetabulum', 'iliac', 'sacroiliac'] },
  { id: 'skull', label: 'Skull X-ray', bodyPart: 'Skull / head', patterns: ['skull', 'cranium', 'cranial'] },
  { id: 'arm', label: 'Arm X-ray', bodyPart: 'Arm / elbow', patterns: ['arm', 'humerus', 'elbow', 'forearm', 'radius', 'ulna'] },
  { id: 'leg', label: 'Leg X-ray', bodyPart: 'Leg', patterns: ['leg', 'femur', 'tibia', 'fibula', 'thigh'] },
];

export function parseXrayText(text) {
  const raw = String(text || '');
  const joined = clean(raw);
  const lower = norm(raw);
  const lines = raw.split('\n').map((l) => clean(l)).filter(Boolean);
  const hasPattern = (text, p) => new RegExp(`(^|[^a-z0-9])${p}([^a-z0-9]|$)`, 'i').test(text);
  // Prefer type words on X-ray/marker lines (e.g. "LEFT WRIST X-RAY") over incidental
  // body-part words inside the findings text.
  const markerText = norm(lines.filter((l) => /x[\s-]?ray|radiograph/i.test(l)).join(' '));
  const match = XRAY_TYPE_PATTERNS.find((item) => item.patterns.some((p) => hasPattern(markerText, p))) ||
    XRAY_TYPE_PATTERNS.find((item) => item.patterns.some((p) => hasPattern(lower, p)));
  const view = (joined.match(/\b(AP\/LAT|PA\/LAT|Lateral|Oblique|Axial|PA|AP|LAT)\s*(?:view|projection)?\b/i) || [])[1] || '';
  const reportSection = /impression|findings|radiologist|report|conclusion/i.test(lower);
  const normalHints = ['no acute', 'normal', 'unremarkable', 'clear', 'no fracture', 'no dislocation', 'well aligned', 'alignment maintained'];
  const abnormalHints = ['fracture', 'opacity', 'consolidation', 'effusion', 'pneumonia', 'dislocation', 'swelling', 'lesion', 'nodule', 'cardiomegaly', 'subluxation'];
  const findings = lines.filter((l) => abnormalHints.some((h) => l.toLowerCase().includes(h)) || normalHints.some((h) => l.toLowerCase().includes(h))).slice(0, 10);

  return {
    xrayType: match ? match.id : '',
    xrayTypeLabel: match ? match.label : '',
    bodyPart: match ? match.bodyPart : '',
    view: clean(view),
    mentionsNormal: normalHints.some((h) => lower.includes(h)),
    mentionsAbnormal: abnormalHints.some((h) => lower.includes(h)),
    reportTextPresent: reportSection,
    findings,
    isUnclear: !match && !reportSection,
    raw: joined,
  };
}

function parseExpiryDate(value) {
  const s = clean(value);
  if (!s) return null;
  const now = new Date();
  const months = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  let year = null;
  let month = null;
  let day = 1;

  const m1 = s.match(/^(\d{1,2})[\/-](\d{2,4})$/);
  if (m1) {
    day = 1;
    month = Number(m1[1]);
    year = Number(m1[2]);
  } else {
    const m2 = s.match(/^([A-Za-z]{3,9})\s*[-/ ]?\s*(\d{2,4})$/);
    if (m2) {
      month = months[m2[1].slice(0, 3).toLowerCase()];
      year = Number(m2[2]);
    } else {
      const m3 = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})$/);
      const m4 = s.match(/^(\d{2,4})[\/-](\d{1,2})[\/-](\d{1,2})$/);
      if (m3) { day = Number(m3[1]); month = Number(m3[2]); year = Number(m3[3]); }
      else if (m4) { year = Number(m4[1]); month = Number(m4[2]); day = Number(m4[3]); }
    }
  }
  if (year != null && year < 100) year += year > 70 ? 1900 : 2000;
  if (!year || !month || month < 1 || month > 12) return null;
  const lastDay = new Date(year, month, 0).getDate();
  const end = new Date(year, month - 1, Math.min(day || lastDay, lastDay), 23, 59, 59);
  return end < now;
}

function findInLines(lines, regex, group = 1) {
  for (const line of lines) {
    const m = line.match(regex);
    if (m) return clean(m[group] || '');
  }
  return '';
}

export function parseMedicineText(text) {
  const raw = String(text || '');
  const joined = clean(raw);
  const lines = raw.split('\n').map((l) => clean(l)).filter(Boolean);
  const datePattern = '([0-9]{1,2}[\\/-][0-9]{2,4}|[A-Za-z]{3,9}\\s*[-/ ]?\\s*[0-9]{2,4}|[0-9]{2,4}[\\/-][0-9]{1,2})';
  const explicitName = findInLines(lines, /\b(?:brand\s+name|product\s+name)\s*[:\-]\s*(.{2,100})/i);
  const name = explicitName ||
    clean(lines.find((l) => l.length > 2 && !/^(?:batch|mfg|mfd|exp|mrp|rs\.?|price|net|qty|dose|dosage|reg\.?|license|each|contains|storage|warning|schedule)/i.test(l)) || '').slice(0, 100);
  const generic = findInLines(lines, /^(?:composition|each\s+(?:tablet|capsule|ml|5ml|tube|spray)\s+contains?|contains?|active\s+ingredient(?:s)?|generic)\s*[:\-]?\s*(.{3,180})$/i)
    .replace(/\s*\.\s*$/, '');
  const strength = (joined.match(/(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|%|w\/w|w\/v|v\/v)(?:\s*\/\s*\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml))?)/i) || [])[1] || '';
  const form = (joined.match(/\b(tablet|tab|capsule|cap|syrup|suspension|injection|inj|drops|drop|cream|ointment|gel|powder|inhaler|spray|solution|lotion)\b/i) || [])[1] || '';
  const expiry = findInLines(lines, new RegExp(`\\b(?:exp(?:iry)?(?:\\s*date)?|use\\s+before)\\s*[:\-]?\\s*${datePattern}`, 'i'));
  const mfg = findInLines(lines, new RegExp(`\\b(?:mfg(?:\\.?\\s*date)?|manufactured(?:\\s*on)?)\\s*[:\-]?\\s*${datePattern}`, 'i'));
  const storage = findInLines(lines, /\b(?:storage|store\s+in|store\s+below|store\s+at|keep\s+in)\s*[:\-]?\s*(.{5,140})$/i)
    .replace(/\s*Keep\s+out\s+of\s+reach.*$/i, '');
  const labeledWarnings = lines.filter((l) => /\b(?:warning|caution|precaution)\b/i.test(l));
  const warnings = labeledWarnings.length ? labeledWarnings : lines.filter((l) => /\b(?:keep\s+out\s+of\s+reach|do\s+not)\b/i.test(l));
  const warningText = clean(warnings.join(' ')).slice(0, 220);
  const schedule = (joined.match(/\b(schedule\s*[hHxX]|prescription\s+drug|rx\s+only)\b/i) || [])[1] || '';
  const allergenTerms = /\b(?:lactose|peanut|soy|soya|gluten|sulphite|sulfite|milk|egg|wheat|aspirin|penicillin)\b/i;
  const explicitAllergen = findInLines(lines, /\b(?:allergen(?:s)?|excipient(?:s)?)\s*[:\-]?\s*(.{3,120})$/i);
  const allergenHint = lines.find((l) => /\bcontains\b/i.test(l) && allergenTerms.test(l)) || '';
  const allergens = explicitAllergen || allergenHint;
  const purpose = findInLines(lines, /\b(?:used\s+for|indications?|treats?|for\s+relief\s+of)\s*[:\-]?\s*(.{5,200})$/i) ||
    findInLines(lines, /\brelief\s+of\s+(.{5,180})$/i);

  const expired = parseExpiryDate(expiry);
  return {
    name,
    generic,
    strength,
    form,
    expiry: clean(expiry),
    mfg: clean(mfg),
    storage: clean(storage),
    warningText,
    schedule,
    allergens,
    purpose,
    expired: expired === true,
    isUnclear: !name && !generic && !strength,
    raw: joined,
  };
}
