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

async function pdfToDataUrl(file) {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const buffer = await file.arrayBuffer();
  const document = await pdfjs.getDocument({ data: buffer }).promise;
  if (!document.numPages) throw new Error('EMPTY_PDF');
  const page = await document.getPage(1);
  const viewport = page.getViewport({ scale: 2 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const context = canvas.getContext('2d');
  await page.render({ canvasContext: context, viewport }).promise;
  return canvas.toDataURL('image/png');
}

export async function extractTextFromFile(file, onProgress = () => {}) {
  onProgress(5);
  const worker = await getWorker(onProgress);
  const source = file.type === 'application/pdf' ? await pdfToDataUrl(file) : file;
  onProgress(12);
  const result = await worker.recognize(source, {}, { text: true });
  onProgress(100);
  return (result.data?.text || '').replace(/\n{3,}/g, '\n\n').trim();
}

const clean = (value) => String(value || '').replace(/\s+/g, ' ').trim();

export function parseFoodText(text) {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  const joined = clean(text);
  const nameLine = lines.find((line) => line.length > 3 && !/^\d/.test(line)) || '';

  const ingredientMatch = joined.match(/ingredients?\s*[:\-]?\s*([\s\S]{0,500}?)(?:nutrition|nutritional|information|per\s*\d+\s*g|storage|best before|$)/i);
  const ingredients = ingredientMatch ? clean(ingredientMatch[1]) : '';

  const findNumber = (patterns) => {
    for (const pattern of patterns) {
      const match = joined.match(pattern);
      if (match) return `${match[1]}${match[2] ? ` ${match[2]}` : ''}`;
    }
    return '';
  };

  const nutrition = {
    calories: findNumber([/(?:energy|calories)[^\d]{0,20}(\d+(?:\.\d+)?)\s*(kcal|kj|cal)?/i]),
    protein: findNumber([/(?:protein)[^\d]{0,20}(\d+(?:\.\d+)?)\s*(g|gm)?/i]),
    carbs: findNumber([/(?:carbohydrate|carbs|total carbohydrate)[^\d]{0,25}(\d+(?:\.\d+)?)\s*(g|gm)?/i]),
    sugar: findNumber([/(?:total sugars?|sugars?)[^\d]{0,20}(\d+(?:\.\d+)?)\s*(g|gm)?/i]),
    fat: findNumber([/(?:total fat|fat)[^\d]{0,20}(\d+(?:\.\d+)?)\s*(g|gm)?/i]),
    fibre: findNumber([/(?:dietary fibre|fiber|fibre)[^\d]{0,20}(\d+(?:\.\d+)?)\s*(g|gm)?/i]),
    sodium: findNumber([/(?:sodium)[^\d]{0,20}(\d+(?:\.\d+)?)\s*(mg)?/i]),
  };

  return { name: clean(nameLine).slice(0, 90), ingredients, nutrition };
}

export function parsePrescriptionText(text) {
  const lines = text.split('\n').map((line) => clean(line)).filter(Boolean);
  const medicineHints = /\b(tab|tablet|cap|capsule|syrup|inj|injection|drops|mg|mcg|ml|susp|cream|ointment)\b/i;
  const dosageHints = /\b(od|bd|tid|qid|sos|stat|once|twice|thrice|daily|after food|before food|empty stomach|for \d+ days)\b/i;
  const instructionHints = /\b(food|water|avoid|rest|review|follow|days|week|morning|evening|night)\b/i;

  return {
    raw: text,
    medicines: lines.filter((line) => medicineHints.test(line)).slice(0, 15),
    dosage: lines.filter((line) => dosageHints.test(line)).slice(0, 15),
    instructions: lines.filter((line) => instructionHints.test(line) && !medicineHints.test(line)).slice(0, 15),
  };
}

export function parseReportText(text) {
  const unitPattern = /(mg\/dl|g\/dl|mmol\/l|iu\/l|ng\/ml|pg\/ml|u\/l|mcg\/dl|fl\/oz|%|kg|cm|bpm|mmhg)/i;
  const rows = [];

  text.split('\n').forEach((rawLine) => {
    const line = clean(rawLine);
    if (!line || line.length < 4) return;
    const match = line.match(/^(.{2,60}?)[\s:.]+([\d.]+-?[\d.]*)\s*(mg\/dl|g\/dl|mmol\/l|iu\/l|ng\/ml|pg\/ml|u\/l|mcg\/dl|%|kg|cm|bpm|mmhg)?(.*)$/i);
    if (!match || !unitPattern.test(`${match[2]} ${match[3] || ''} ${match[4] || ''}`)) return;
    const rangeMatch = (match[4] || '').match(/[\[(]?\s*([\d.]+\s*[-–]\s*[\d.]+)\s*[\])]?/);
    rows.push({
      test: clean(match[1]).slice(0, 60),
      result: clean(match[2]),
      unit: clean(match[3] || ''),
      reference: rangeMatch ? clean(rangeMatch[1]) : '',
    });
  });

  return rows.slice(0, 25);
}
