import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, FileText, ScanLine, Trash2, UploadCloud, X } from 'lucide-react';
import SmartImage from '../components/SmartImage';
import { Alert, EmptyState, ProgressBar, SectionHeading, Spinner } from '../components/UI';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { IMAGES } from '../data/images';
import { SCANNER_TYPES, XRAY_TYPES } from '../data/sectors';
import { extractTextFromFile, detectBarcodes, parseFoodText, analyzeReportText, parseXrayText, parseMedicineText } from '../services/ocrService';
import { lookupDrugReference, lookupFoodReference } from '../services/referenceData';
import { deleteScanFile, formatBytes, revokeScanPreview, uploadScanFile } from '../services/storageService';
import { deleteUpload, saveUpload } from '../services/dataService';
import { formatDate } from '../utils/helpers';
import { useAssistant } from '../hooks/useAssistant';
import { analyzeScanWithAI } from '../services/scanAiService';
import { firebaseReady } from '../services/firebase';

const DEMO_TEXT = {
  food: 'ORGANIC OATS\nIngredients: rolled oats, almonds, flax seeds, salt\nAllergens: Contains tree nuts\nNutrition per 100g: Energy 380 kcal, Protein 13g, Carbohydrate 67g, Sugar 1g, Fat 7g, Saturated Fat 1g, Fibre 10g, Sodium 5mg',
  medicine: 'Paracetamol Tablets IP 500mg\nEach tablet contains Paracetamol IP 500mg\nUsed for relief of fever and mild pain\nStorage: Store below 25 C. Keep out of reach of children.\nMfg: 01/2025  Exp: 12/2027\nSchedule H warning: To be sold by retail on prescription of a registered medical practitioner only.',
  xray: 'CHEST X-RAY PA VIEW\nFindings: Lungs are clear. No acute consolidation or effusion.\nHeart size normal. No fracture seen.\nImpression: Normal chest radiograph.',
  blood: 'Hemoglobin 10.8 g/dL (12-16)\nRBC 4.1 million/uL (4.0-5.5)\nWBC 12500 cells/uL (4000-11000)\nPlatelet Count 180000 /uL (150000-450000)\nHematocrit 34 % (36-48)\nMCV 74 fL (80-100)\nMCH 24 pg (27-33)\nMCHC 30 g/dL (32-36)\nFasting Glucose 118 mg/dL (70-100)\nHbA1c 6.2 % (4.0-5.6)\nCreatinine 1.0 mg/dL (0.6-1.3)\nALT 42 U/L (7-56)\nFerritin 12 ng/mL (20-250)\nVitamin B12 320 pg/mL (200-900)\nESR 28 mm/hr (0-20)\nCRP 8 mg/L (0-5)',
  urine: 'Urine Routine Examination\nColour: Pale Yellow\nAppearance: Slightly turbid\npH: 6.5 (4.5-8.0)\nSpecific Gravity: 1.020 (1.005-1.030)\nProtein: Trace\nGlucose: Negative\nKetones: Negative\nNitrite: Positive\nLeukocyte Esterase: Positive\nPus Cells: 12-15 /hpf (0-5)\nRBC: 2-3 /hpf (0-2)\nEpithelial Cells: 4-6 /hpf (0-5)\nBacteria: Present',
  other: 'Thyroid Profile Report\nTSH 7.8 uIU/mL (0.4-4.5)\nFree T4 0.7 ng/dL (0.8-1.8)\nFree T3 2.8 pg/mL (2.3-4.2)\nImpression: Pattern may need doctor review. Correlate clinically.',
  report: 'Hemoglobin 10.8 g/dL (12-16)\nRBC 4.1 million/uL (4.0-5.5)\nWBC 12500 cells/uL (4000-11000)',
};

function CardShell({ title, children, subtitle }) {
  return (
    <div className="card min-w-0 p-5 sm:p-6">
      <h3 className="break-words text-lg font-extrabold text-ink-900">{title}</h3>
      {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}

function StatusBadge({ status, t }) {
  const map = {
    low: 'bg-amber-100 text-amber-800',
    normal: 'bg-emerald-100 text-emerald-800',
    high: 'bg-orange-100 text-orange-800',
    critical: 'bg-red-100 text-red-800',
    unknown: 'bg-slate-100 text-slate-700',
  };
  const label = t(`scanner.${status === 'normal' ? 'normal' : status}`);
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${map[status] || map.unknown}`}>{label}</span>;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('READ_FAILED'));
    reader.readAsDataURL(file);
  });
}

async function makeImageDataUrl(file, maxEdge = 1280, quality = 0.78) {
  if (!file?.type?.startsWith('image/')) return '';
  const raw = await readFileAsDataUrl(file);
  if (!raw.startsWith('data:image/')) return '';
  // Skip resize when already small enough.
  if (raw.length <= 900000) return raw;
  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'));
    image.src = raw;
  });
  const scale = Math.min(1, maxEdge / Math.max(img.width || 1, img.height || 1));
  const w = Math.max(1, Math.round((img.width || 1) * scale));
  const h = Math.max(1, Math.round((img.height || 1) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', quality);
}

// Deterministic reference-data enrichment used when hosted AI vision is unavailable.
// Only published USDA/openFDA values are added; unmatched fields stay empty/unclear.
async function enrichWithReferences(type, parsed, extractedText, barcodeValue) {
  let local = parsed;
  let analysis = null;
  let referenceNote = '';

  if (type === 'food') {
    const textQuery = String(local?.name || '').trim()
      || String(extractedText || '').split('\n').map((l) => l.trim()).find((l) => l.length > 3 && l.length < 60 && !/^(ingredients?|nutrition|energy|calories|protein|carbohydrate|fat|brand|barcode)/i.test(l)) || '';
    let ref = await lookupFoodReference({ query: textQuery, gtin: barcodeValue }).catch(() => null);
    if (!ref?.found && barcodeValue) {
      ref = await lookupFoodReference({ query: '', gtin: barcodeValue }).catch(() => null);
    }
    if (ref?.found) {
      const existing = local?.nutrition || {};
      const mergedNutrition = Object.fromEntries(
        Object.entries(ref.nutrition).map(([k, v]) => [k, existing[k] || v]),
      );
      const labelHasNutrition = Object.values(local?.nutrition || {}).some(Boolean);
      const nutritionSourceText = labelHasNutrition
        ? `Printed label / visible package information (unreadable values cross-checked with ${ref.source})`
        : ref.source;
      const matchedLabel = local?.name || ref.description;
      local = {
        ...(local || {}),
        name: matchedLabel,
        brand: local?.brand || ref.brand || '',
        foodCategory: local?.foodCategory || ref.category || '',
        ingredients: local?.ingredients || ref.ingredients || '',
        nutrition: mergedNutrition,
        nutritionBasis: local?.nutritionBasis || ref.basis,
        referenceSource: ref.source,
        isUnclear: false,
      };
      referenceNote = `Nutrition reference: ${ref.source} for "${ref.description}". Printed label values take priority when visible.`;
      const num = (value) => Number.parseFloat(String(value || '')) || 0;
      const higherIntake = num(mergedNutrition.sugar) >= 15
        || num(mergedNutrition.sodium) >= 400
        || num(mergedNutrition.saturatedFat) >= 5;
      const mealNote = higherIntake
        ? 'Check the printed serving size and keep the portion modest; this reference value is per 100 g.'
        : 'May be included as part of a balanced meal when the portion fits your daily intake.';
      analysis = {
        summary: referenceNote,
        nutritionSource: nutritionSourceText,
        nutritionBasis: local.nutritionBasis,
        nutrition: mergedNutrition,
        productName: matchedLabel,
        brandName: local.brand,
        foodCategory: local.foodCategory,
        ingredients: local.ingredients,
        howToUseHealthy: [
          'Compare this nutrition reference with the printed label on your actual pack before deciding how it fits your meals.',
          'Balance the meal with vegetables, protein and whole grains as appropriate for your needs.',
        ],
        mealUse: {
          breakfast: mealNote,
          lunch: mealNote,
          dinner: mealNote,
          eveningSnack: higherIntake
            ? 'Prefer a small portion and check added sugar/salt on the pack; choose water or an unsweetened drink.'
            : 'A modest portion can fit as a snack alongside water or an unsweetened drink.',
        },
        servingGuidance: 'Use the serving size printed on your pack; the reference values shown here are per 100 g unless the label states otherwise.',
        frequency: higherIntake
          ? 'Moderate or occasional use if you are limiting sugar, sodium or saturated fat; compare with lower-sugar/lower-salt options.'
          : 'Can be part of regular balanced meals in a varied diet.',
        limitations: [
          `Reference values come from ${ref.source} and may differ from your exact product or preparation; printed label values take priority.`,
          'No medical diagnosis, allergy assurance or personalised dose is provided.',
        ],
        healthierAlternatives: local.healthierAlternatives?.length
          ? local.healthierAlternatives
          : (higherIntake
            ? ['Compare similar products for less added sugar, sodium or saturated fat on the label.', 'Choose whole, minimally processed foods for everyday meals.']
            : ['Include a variety of whole, minimally processed foods across the week.']),
      };
    }
  }

  if (type === 'medicine' && (local?.name || local?.generic || local?.activeIngredients?.length)) {
    const ref = await lookupDrugReference({
      name: local.name,
      generic: local.generic,
      activeIngredients: local.activeIngredients,
    }).catch(() => null);
    if (ref?.found) {
      referenceNote = `Drug reference: ${ref.source}. Verify your exact product, strength and suitability with a pharmacist or doctor; no dosage is provided.`;
      analysis = {
        summary: referenceNote,
        brandName: local.name || '',
        genericName: local.generic || ref.genericName,
        activeIngredients: local.activeIngredients?.length ? local.activeIngredients : ref.activeIngredients,
        medicineCategory: local.medicineCategory || local.form || '',
        form: local.form,
        strength: local.strength,
        whatItIs: [local.whatItIs, ref.purpose, `Published reference: ${ref.source} for a label containing ${ref.genericName || ref.activeIngredients.join(', ') || 'the same active ingredient'}.`].filter(Boolean).join(' '),
        usedFor: ref.usedFor ? [ref.usedFor] : (local.purpose ? [local.purpose] : []),
        howItWorks: '',
        mainPurpose: '',
        children: { suitability: ref.children || 'Check the printed package insert and ask a pediatrician; children are not small adults.', precautions: [], ageRestrictions: '', supervisionNote: '' },
        adults: { suitability: ref.adults ? 'Follow the published label indications; consult a doctor/pharmacist for your situation.' : 'Verify with a pharmacist.', precautions: [], ageRestrictions: '', supervisionNote: '' },
        elderly: { suitability: ref.elderly || 'Older adults may have kidney/liver changes and more interactions; consult a doctor before use.', precautions: [], kidneyLiverNote: '', interactionNote: '' },
        commonSideEffects: ref.commonSideEffects ? [ref.commonSideEffects] : [],
        seriousWarnings: ref.seriousWarnings ? [ref.seriousWarnings] : [],
        allergyWarnings: ref.allergyWarnings ? [ref.allergyWarnings] : [],
        interactions: ref.interactions ? [ref.interactions] : [],
        avoidOrCaution: [],
        howToUseSafely: ['Follow the prescribed dose and duration; do not start, stop or change medicines without a healthcare professional.'],
        storage: local.storage || ref.storage,
        expiryDate: local.expiry,
        manufactureDate: local.mfg,
        prescriptionStatus: local.schedule,
        unclear: [],
        disclaimer: referenceNote,
      };
    }
  }

  return { parsed: local, analysis, referenceNote };
}

function AiStatus({ status, t }) {
  if (!status || status === 'idle') return null;
  const map = {
    loading: { type: 'info', text: t('scanner.aiLoading') },
    ok: { type: 'success', text: t('scanner.aiReady') },
    fallback: { type: 'warning', text: t('scanner.aiFallback') },
    unavailable: { type: 'warning', text: t('scanner.aiUnavailable') },
    consent: { type: 'warning', text: t('scanner.aiConsentNeeded') },
    auth: { type: 'warning', text: t('scanner.aiAuthNeeded') },
    error: { type: 'warning', text: t('scanner.aiFallback') },
    xrayUnavailable: { type: 'warning', text: t('scanner.xrayAnalysisUnavailable') },
  };
  const item = map[status] || map.fallback;
  return <Alert type={item.type} className="mt-3">{item.text}</Alert>;
}

function ListBlock({ title, items, tone = 'slate' }) {
  if (!items?.length) return null;
  const tones = {
    slate: 'bg-slate-50 text-slate-800',
    emerald: 'bg-emerald-50 text-emerald-900',
    amber: 'bg-amber-50 text-amber-900',
    red: 'bg-red-50 text-red-900',
  };
  return (
    <div className={`rounded-2xl p-4 text-sm ${tones[tone] || tones.slate}`}>
      <p className="font-bold">{title}</p>
      <ul className="mt-2 list-disc ps-5 space-y-1">
        {items.map((item, i) => <li key={i}>{typeof item === 'string' ? item : `${item.item}: ${item.reason}${item.whoShouldLimit ? ` (${item.whoShouldLimit})` : ''}`}</li>)}
      </ul>
    </div>
  );
}

function TextBlock({ title, text, tone = 'plain' }) {
  if (!text) return null;
  const tones = {
    plain: 'rounded-xl bg-slate-50 px-3 py-2',
    info: 'rounded-xl bg-sky-50 px-3 py-2 text-sky-950',
    amber: 'rounded-xl bg-amber-50 px-3 py-2 text-amber-950',
    green: 'rounded-xl bg-emerald-50 px-3 py-2 text-emerald-950',
  };
  return (
    <div className={tones[tone] || tones.plain}>
      <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">{title}</p>
      <p className="mt-1 leading-relaxed">{text}</p>
    </div>
  );
}

function GroupBlock({ title, group, t }) {
  const g = group && typeof group === 'object' ? group : {};
  const lines = [];
  if (g.suitability) lines.push(g.suitability);
  if (g.ageRestrictions) lines.push(`${t('scanner.medAgeRestrictions')}: ${g.ageRestrictions}`);
  if (g.supervisionNote) lines.push(`${t('scanner.medSupervisionNote')}: ${g.supervisionNote}`);
  if (g.kidneyLiverNote) lines.push(`${t('scanner.medKidneyLiver')}: ${g.kidneyLiverNote}`);
  if (g.interactionNote) lines.push(`${t('scanner.medInteractions')}: ${g.interactionNote}`);
  if (!lines.length && !g.precautions?.length) return null;
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
      <p className="font-extrabold text-ink-900">{title}</p>
      {lines.map((line, i) => <p key={i} className="mt-1.5 leading-relaxed text-slate-700">{line}</p>)}
      {g.precautions?.length > 0 && <ul className="mt-2 list-disc ps-5 space-y-1 text-slate-700">{g.precautions.map((x, i) => <li key={i}>{x}</li>)}</ul>}
    </div>
  );
}

function FoodResult({ result, t, ai }) {
  const r = result || {};
  const localNutrition = r.nutrition || {};
  const aiNutrition = ai?.nutrition || {};
  const rows = [
    [t('scanner.calories'), localNutrition.calories || aiNutrition.calories],
    [t('scanner.protein'), localNutrition.protein || aiNutrition.protein],
    [t('scanner.carbs'), localNutrition.carbs || aiNutrition.carbs],
    [t('scanner.fat'), localNutrition.fat || aiNutrition.totalFat],
    [t('scanner.sugar'), localNutrition.sugar || aiNutrition.sugar],
    [t('scanner.fibre'), localNutrition.fibre || aiNutrition.fibre],
    [t('scanner.sodium'), localNutrition.sodium || aiNutrition.sodium],
    ['Saturated fat', localNutrition.saturatedFat || aiNutrition.saturatedFat],
    ['Trans fat', localNutrition.transFat || aiNutrition.transFat],
    ['Cholesterol', localNutrition.cholesterol],
  ].filter(([, value]) => value);
  const basis = r.nutritionBasis || ai?.nutritionBasis || '';
  const nutritionSource = ai?.nutritionSource || (rows.length ? t('scanner.nutritionSourceLabel') : '');
  const brand = r.brand || ai?.brandName || '';
  const productName = ai?.productName || r.name || '';
  const category = ai?.foodCategory || r.foodCategory || '';
  const ingredients = r.ingredients || ai?.ingredients || '';
  const additives = [...new Set([...(r.additives || []), ...(ai?.additivesOrPreservatives || [])])];
  const allergens = [...new Set([...(r.allergens || []), ...(ai?.allergens || [])])];
  const caution = [...(r.cautionIngredients || []), ...(ai?.cautionIngredients || [])];
  const alternatives = [...new Set([...(r.healthierAlternatives || []), ...(ai?.healthierAlternatives || [])])];
  const expiry = r.expiry || ai?.expiryDate || '';
  const storage = r.storage || ai?.storage || '';
  const whatGoodFor = [...new Set([...(ai?.whatGoodFor?.length ? ai.whatGoodFor : (r.whatGoodFor || []))])];
  const healthBenefits = [...new Set([...(ai?.healthBenefits?.length ? ai.healthBenefits : (r.healthBenefits || []))])];
  const nutrientSupport = ai?.nutrientSupport || [];
  const limitations = ai?.limitations || [];
  const howToUse = ai?.howToUseHealthy || [];
  const mealUse = ai?.mealUse || {};
  const combinations = ai?.healthyCombinations || [];
  const servingGuidance = ai?.servingGuidance || '';
  const frequency = ai?.frequency || '';
  const precautions = [...new Set([...(r.precautions || []), ...(ai?.precautions || [])])];
  const sf = ai?.suitableFor || {};
  const suitabilityRows = [
    [t('scanner.suitableChildren'), sf.children],
    [t('scanner.suitableAdults'), sf.adults],
    [t('scanner.suitableElderly'), sf.elderly],
    [t('scanner.suitableFitness'), sf.fitness || sf.weightManagement],
    [t('scanner.suitableWeight'), sf.weightManagement],
    [t('scanner.suitableProtein'), sf.proteinNeeds],
    [t('scanner.suitableIron'), sf.ironNeeds],
    [t('scanner.suitableFibre'), sf.fibreNeeds],
  ].filter(([, v], i, arr) => v && arr.findIndex(([k]) => k === arr[i][0]) === i);
  const finalSummary = ai?.finalSummary || ai?.summary || '';
  const unclear = (ai?.unclear?.length > 0) || r.isUnclear || (!productName && !ingredients && rows.length === 0);

  return (
    <div className="space-y-4 text-sm">
      {unclear && <Alert type="warning"><p className="font-bold">{t('scanner.uploadClearerImage')}</p><p className="mt-1 text-xs">{t('scanner.notVisible')}</p></Alert>}
      {ai?.unclear?.length > 0 && <ListBlock title={t('scanner.notVisible')} items={ai.unclear} tone="slate" />}

      <div className="rounded-2xl bg-slate-50 p-4">
        <p className="font-extrabold text-ink-900">1. {t('scanner.productName')}</p>
        {productName && <p className="mt-1"><span className="font-semibold">{t('scanner.productName')}:</span> {productName}</p>}
        {brand && <p className="mt-1"><span className="font-semibold">{t('scanner.brandName')}:</span> {brand}</p>}
        {!productName && !brand && <p className="mt-1 text-slate-500">{t('scanner.notFound')}</p>}
      </div>
      {category && <TextBlock title={`2. ${t('scanner.foodCategory')}`} text={category} />}
      {ingredients && <TextBlock title={`3. ${t('scanner.ingredients')}`} text={ingredients} />}
      <div>
        <p className="font-extrabold text-ink-900">4. {t('scanner.nutrition')}{basis ? ` — ${t('scanner.nutritionBasis')}: ${basis}` : ''}</p>
        {nutritionSource && <p className="mt-1 text-xs text-slate-500">{t('scanner.nutritionSource')}: {nutritionSource}</p>}
        {rows.length > 0 ? (
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {rows.map(([label, value]) => (
              <div key={label} className="flex justify-between rounded-xl bg-brand-50 px-3 py-2 text-sm">
                <span className="font-semibold text-slate-600">{label}</span>
                <span className="font-bold text-ink-900">{value}</span>
              </div>
            ))}
          </div>
        ) : <p className="mt-1 text-slate-500">{t('scanner.notVisible')}</p>}
      </div>
      {(whatGoodFor.length > 0 || nutrientSupport.length > 0) && <ListBlock title={`5. ${t('scanner.whatGoodFor')}`} items={[...new Set([...whatGoodFor, ...nutrientSupport])]} tone="green" />}
      {(healthBenefits.length > 0 || limitations.length > 0) && (
        <div className="space-y-2">
          {healthBenefits.length > 0 && <ListBlock title={`6. ${t('scanner.healthBenefits')}`} items={healthBenefits} tone="green" />}
          {limitations.length > 0 && <ListBlock title={t('scanner.limitations')} items={limitations} tone="amber" />}
        </div>
      )}
      {(howToUse.length > 0 || mealUse.breakfast || mealUse.lunch || mealUse.dinner || servingGuidance || frequency) && (
        <div className="rounded-2xl bg-slate-50 p-4 space-y-2">
          <p className="font-extrabold text-ink-900">7. {t('scanner.howToUseHealthy')}</p>
          {howToUse.length > 0 && <ul className="list-disc ps-5 space-y-1">{howToUse.map((x, i) => <li key={i}>{x}</li>)}</ul>}
          {mealUse.breakfast && <p><span className="font-semibold">{t('scanner.breakfastUse')}:</span> {mealUse.breakfast}</p>}
          {mealUse.lunch && <p><span className="font-semibold">{t('scanner.lunchUse')}:</span> {mealUse.lunch}</p>}
          {mealUse.dinner && <p><span className="font-semibold">{t('scanner.dinnerUse')}:</span> {mealUse.dinner}</p>}
          {mealUse.eveningSnack && <p><span className="font-semibold">{t('scanner.eveningSnackUse')}:</span> {mealUse.eveningSnack}</p>}
          {servingGuidance && <p><span className="font-semibold">{t('scanner.servingGuidance')}:</span> {servingGuidance}</p>}
          {frequency && <p><span className="font-semibold">{t('scanner.frequency')}:</span> {frequency}</p>}
        </div>
      )}
      {combinations.length > 0 && <ListBlock title={`8. ${t('scanner.healthyCombinations')}`} items={combinations} />}
      {suitabilityRows.length > 0 && (
        <div className="rounded-2xl bg-slate-50 p-4">
          <p className="font-extrabold text-ink-900">9. {t('scanner.suitabilityGroups')}</p>
          <div className="mt-2 space-y-1.5">
            {suitabilityRows.map(([label, text]) => <p key={label}><span className="font-semibold">{label}:</span> {text}</p>)}
          </div>
        </div>
      )}
      {(precautions.length > 0 || additives.length > 0 || allergens.length > 0 || caution.length > 0 || expiry || storage) && (
        <div className="space-y-2 rounded-2xl bg-amber-50/70 p-4">
          <p className="font-extrabold text-amber-950">10. {t('scanner.foodPrecautions')}</p>
          {precautions.map((p, i) => <p key={i} className="leading-relaxed">{p}</p>)}
          {allergens.length > 0 && <p><span className="font-semibold">{t('scanner.allergens')}:</span> {r.allergenText || allergens.join(', ')}{r.mayContain?.length > 0 ? ` (${t('scanner.mayContain')}: ${r.mayContain.join(', ')})` : ''}</p>}
          {additives.length > 0 && <p><span className="font-semibold">{t('scanner.additives')}:</span> {additives.join(', ')}</p>}
          {caution.length > 0 && <ul className="list-disc ps-5">{caution.map((c, i) => <li key={i}>{typeof c === 'string' ? c : `${c.item}: ${c.reason}${c.whoShouldLimit ? ` (${c.whoShouldLimit})` : ''}`}</li>)}</ul>}
          {(expiry || storage) && <p><span className="font-semibold">{t('scanner.expiryStorage')}:</span> {[expiry && `${t('scanner.expiryDate')}: ${expiry}`, storage && `${t('scanner.storage')}: ${storage}`].filter(Boolean).join(' · ')}</p>}
        </div>
      )}
      {alternatives.length > 0 && <ListBlock title={`11. ${t('scanner.healthierAlternatives')}`} items={alternatives} tone="emerald" />}
      <Alert type="info"><p className="font-bold">12. {t('scanner.finalSummary')}</p><p className="mt-1">{finalSummary || (rows.length || ingredients ? t('scanner.foodDisclaimer') : t('scanner.notFound'))}</p></Alert>
    </div>
  );
}

function MedicineResult({ result, t, ai }) {
  if (!result && !ai) return null;
  const r = result || {};
  const a = ai || {};
  const name = a.brandName || r.name || '';
  const generic = a.genericName || r.generic || '';
  const active = a.activeIngredients?.length ? a.activeIngredients : (r.activeIngredients || []);
  const category = a.medicineCategory || r.medicineCategory || a.form || r.form || '';
  const strength = a.strength || r.strength || '';
  const identityLines = [generic && `${t('scanner.genericName')}: ${generic}`, active.length > 0 && `${t('scanner.medActiveIngredients')}: ${active.join(', ')}`, category && `${t('scanner.medCategory')}: ${category}`, strength && `${t('scanner.strength')}: ${strength}`, (a.prescriptionStatus || r.schedule) && `${t('scanner.prescriptionOnly')}: ${a.prescriptionStatus || r.schedule}`, (a.expiryDate || r.expiry) && `${t('scanner.expiryDate')}: ${a.expiryDate || r.expiry}`, (a.manufactureDate || r.mfg) && `${t('scanner.manufactureDate')}: ${a.manufactureDate || r.mfg}`, (a.storage || r.storage) && `${t('scanner.storage')}: ${a.storage || r.storage}`].filter(Boolean);
  const usedFor = a.usedFor?.length ? a.usedFor : (a.commonUses?.length ? a.commonUses : (r.purpose ? [r.purpose] : []));
  const conditions = a.symptomsOrConditions || [];
  const sideEffects = a.commonSideEffects || [];
  const serious = a.seriousWarnings || [];
  const warnings = [
    ...(a.allergyWarnings || []),
    ...(a.interactions || []),
    ...(a.avoidOrCaution || []),
    ...(a.precautions || []),
    ...(a.notIntendedFor?.length ? [a.notIntendedFor.join('; ')] : []),
    ...(r.warningText ? [r.warningText] : []),
  ];
  const expiryValue = String(a.expiryDate || r.expiry || '');
  const expiryYear = Number((expiryValue.match(/20\d{2}/) || [])[0]);
  const expired = r.expired === true || Boolean(expiryYear && expiryYear < new Date().getFullYear());
  const unclear = r.isUnclear || a.unclear?.length > 0 || !name;

  return (
    <div className="space-y-4 text-sm">
      {unclear && <Alert type="warning"><p className="font-bold">{t('scanner.uploadClearerImage')}</p><p className="mt-1">{t('scanner.medIdentityUnclear')}</p>{a.unclear?.length > 0 && <ul className="mt-2 list-disc ps-5">{a.unclear.map((u, i) => <li key={i}>{u}</li>)}</ul>}</Alert>}
      {a.summary && <Alert type="info"><p className="font-bold">{t('scanner.simpleExplanation')}</p><p className="mt-1">{a.summary}</p></Alert>}

      <div className="rounded-2xl bg-slate-50 p-4">
        <p className="font-extrabold text-ink-900">1. {t('scanner.medName')}</p>
        <p className="mt-1 text-base font-bold">{name || t('scanner.notFound')}</p>
        {identityLines.map((line, i) => <p key={i} className="mt-1 text-slate-700">{line}</p>)}
      </div>
      <TextBlock title={`2. ${t('scanner.medWhatIs')}`} text={a.whatItIs || r.whatItIs} tone="info" />
      {usedFor.length > 0 && <ListBlock title={`3. ${t('scanner.medUsedFor')}`} items={usedFor} tone="green" />}
      {conditions.length > 0 && <ListBlock title={`4. ${t('scanner.medConditions')}`} items={conditions} />}
      <TextBlock title={`5. ${t('scanner.medHowWorks')}`} text={a.howItWorks} tone="info" />
      {(a.mainPurpose || a.benefits?.length > 0) && (
        <div className="space-y-2">
          {a.mainPurpose && <TextBlock title={`6. ${t('scanner.medPurpose')}`} text={a.mainPurpose} />}
          {a.benefits?.length > 0 && <ListBlock title={t('scanner.medBenefits')} items={a.benefits} tone="green" />}
        </div>
      )}
      <GroupBlock title={`7. ${t('scanner.medChildren')}`} group={a.children} t={t} />
      <GroupBlock title={`8. ${t('scanner.medAdults')}`} group={a.adults} t={t} />
      <GroupBlock title={`9. ${t('scanner.medElderly')}`} group={a.elderly} t={t} />
      {sideEffects.length > 0 && <ListBlock title={`10. ${t('scanner.medSideEffects')}`} items={sideEffects} tone="amber" />}
      <div className="space-y-2">
        <p className="font-extrabold text-ink-900">11. {t('scanner.medWarnings')}</p>
        {serious.length > 0 && <ListBlock title={t('scanner.medSeriousWarnings')} items={serious} tone="red" />}
        {warnings.length > 0 && <ListBlock title={t('scanner.medWarnings')} items={[...new Set(warnings)]} tone="amber" />}
        {a.howToUseSafely?.length > 0 && <ListBlock title={t('scanner.medHowToUse')} items={a.howToUseSafely} />}
        {(expired || a.expiredConcern) && <Alert type="danger"><p className="font-bold">{t('scanner.expiredWarning')}</p>{a.expiredConcern && <p className="mt-1">{a.expiredConcern}</p>}</Alert>}
        <Alert type="warning">{t('scanner.medFollowPrescribed')}</Alert>
      </div>
      <Alert type="info"><p className="font-bold">12. {t('scanner.medWhenToConsult')}</p><p className="mt-1">{t('scanner.consultDoctorMedicine')}</p></Alert>
      <Alert type="warning"><p className="font-bold">{t('scanner.medicineSafety')}</p><p className="mt-1">{t('scanner.medicineDisclaimer')}</p></Alert>
    </div>
  );
}

function ReportResult({ parsed, t, ai }) {
  const rows = Array.isArray(parsed?.rows) ? parsed.rows : (Array.isArray(parsed) ? parsed : []);
  const abnormal = rows.filter((r) => ['low', 'high', 'critical'].includes(r.status));
  const critical = rows.filter((r) => r.status === 'critical');
  if (!rows.length && !ai) return <p className="text-sm text-slate-500">{t('scanner.notFound')}</p>;
  const category = parsed?.category || ai?.reportCategory || '';
  const categoryKey = `scanner.reportCategory${category.charAt(0).toUpperCase()}${category.slice(1)}`;
  const categoryLabel = category && t(categoryKey) !== categoryKey ? t(categoryKey) : '';
  const params = ai?.parameters || [];

  return (
    <div className="space-y-4">
      {categoryLabel && <Alert type="info"><p className="text-sm"><span className="font-bold">{t('scanner.docType')}:</span> {categoryLabel}</p></Alert>}
      {rows.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-3">
          <div className="rounded-2xl bg-slate-50 p-3"><p className="text-xs font-bold text-slate-500">{t('scanner.totalTests')}</p><p className="text-xl font-extrabold text-ink-900">{rows.length}</p></div>
          <div className="rounded-2xl bg-amber-50 p-3"><p className="text-xs font-bold text-amber-700">{t('scanner.abnormalCount')}</p><p className="text-xl font-extrabold text-amber-900">{abnormal.length}</p></div>
          <div className="rounded-2xl bg-red-50 p-3"><p className="text-xs font-bold text-red-700">{t('scanner.criticalCount')}</p><p className="text-xl font-extrabold text-red-900">{critical.length}</p></div>
        </div>
      )}

      {ai?.plainLanguageSummary && <Alert type="info"><p className="font-bold">{t('scanner.simpleExplanation')}</p><p className="mt-1 text-sm">{ai.plainLanguageSummary}</p></Alert>}
      {(critical.length > 0 || ai?.urgentFindings?.length > 0) && <Alert type="danger"><p className="font-bold">{t('scanner.urgentAttention')}</p><p className="mt-1 text-sm">{critical.map((r) => r.test).join(', ')}{ai?.urgentFindings?.length ? ` ${ai.urgentFindings.join(' ')}` : ''} {t('scanner.verifyWithDoctor')}</p></Alert>}

      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-sm">
            <thead><tr className="border-b border-brand-100 text-start text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pe-2">{t('scanner.test')}</th><th className="py-2 pe-2">{t('scanner.result')}</th><th className="py-2 pe-2">{t('scanner.unit')}</th><th className="py-2 pe-2">{t('scanner.reference')}</th><th className="py-2 pe-2">{t('scanner.status')}</th><th className="py-2">{t('scanner.meaning')}</th>
            </tr></thead>
            <tbody>{rows.map((row, i) => (
              <tr key={i} className={`border-b border-slate-100 align-top ${row.status === 'critical' ? 'bg-red-50/50' : row.status === 'high' || row.status === 'low' ? 'bg-amber-50/40' : ''}`}>
                <td className="py-2 pe-2 font-semibold">{row.test}</td>
                <td className="py-2 pe-2 font-bold">{row.result}</td>
                <td className="py-2 pe-2">{row.unit || '—'}</td>
                <td className="py-2 pe-2 text-slate-500">{row.reference || '—'}{row.referenceSource === 'general' ? <span className="ms-1 text-[10px]">({t('scanner.referenceSourceGeneral')})</span> : ''}</td>
                <td className="py-2 pe-2"><StatusBadge status={row.status || 'unknown'} t={t} /></td>
                <td className="py-2 text-slate-600">{row.whatItIs || row.meaning || ''}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}

      {params.length > 0 && (
        <div className="space-y-3">
          <h4 className="font-extrabold text-ink-900">{t('scanner.parameterDetails')}</h4>
          {params.map((p, i) => (
            <div key={i} className="rounded-2xl border border-brand-100 bg-white p-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-ink-900">{p.name}</span>
                {p.reportedValue && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-bold">{p.reportedValue}{p.referenceRange ? ` (ref: ${p.referenceRange})` : ''}</span>}
                {p.status && <StatusBadge status={p.status} t={t} />}
              </div>
              {p.whatItIs && <p className="mt-2"><span className="font-semibold">{t('scanner.testWhatIs')}</span> {p.whatItIs}</p>}
              {p.whyTested && <p className="mt-1"><span className="font-semibold">{t('scanner.testWhy')}</span> {p.whyTested}</p>}
              {p.whatItMeans && <p className="mt-1"><span className="font-semibold">{t('scanner.meaning')}:</span> {p.whatItMeans}</p>}
              {p.possibleReasons?.length > 0 && <p className="mt-1"><span className="font-semibold">{t('scanner.testPossibleReasons')}:</span> {p.possibleReasons.join('; ')}</p>}
              {p.precautions?.length > 0 && <p className="mt-1"><span className="font-semibold">{t('scanner.testPrecautions')}:</span> {p.precautions.join('; ')}</p>}
              {p.doctor && <p className="mt-1 text-slate-600"><span className="font-semibold">{t('scanner.doctorLabel')}:</span> {p.doctor}</p>}
            </div>
          ))}
        </div>
      )}

      {rows.length > 0 && (
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3 text-sm">
          <p className="font-bold text-emerald-900">{t('scanner.normalFindings')}</p>
          <p className="mt-1 text-emerald-800">{rows.filter((r) => r.status === 'normal').length > 0 ? rows.filter((r) => r.status === 'normal').map((r) => r.test).join(', ') : (ai?.normalFindingsNote || t('scanner.notFound'))}</p>
        </div>
      )}

      {abnormal.length > 0 && (
        <div className="space-y-3">
          <h4 className="font-extrabold text-ink-900">{t('scanner.abnormalFindings')} / {t('scanner.precautions')}</h4>
          {abnormal.slice(0, 12).map((row, i) => {
            const aiMatch = (ai?.abnormalFindings || []).find((f) => f.test && row.test.toLowerCase().includes(String(f.test).toLowerCase().slice(0, 4))) ||
              params.find((p) => p.name && (row.test.toLowerCase().includes(p.name.toLowerCase().slice(0, 4)) || p.name.toLowerCase().includes(row.test.toLowerCase().slice(0, 4))));
            return (
              <div key={i} className="rounded-2xl border border-amber-100 bg-amber-50/50 p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2"><span className="font-bold text-ink-900">{row.test}</span><StatusBadge status={row.status} t={t} /></div>
                {row.whatItIs && <p className="mt-1 text-slate-700"><span className="font-semibold">{t('scanner.testWhatIs')}:</span> {row.whatItIs}</p>}
                {row.whyTested && <p className="mt-1 text-slate-700"><span className="font-semibold">{t('scanner.testWhy')}:</span> {row.whyTested}</p>}
                <p className="mt-1 text-slate-700"><span className="font-semibold">{t('scanner.advice')}:</span> {row.advice}</p>
                {(aiMatch?.whatItMayMean || aiMatch?.whatItMeans) && <p className="mt-1 text-slate-700"><span className="font-semibold">{t('scanner.meaning')}:</span> {aiMatch.whatItMayMean || aiMatch.whatItMeans}</p>}
                {(row.possibleReasons?.length > 0 || aiMatch?.possibleReasons?.length > 0) && <p className="mt-1 text-slate-700"><span className="font-semibold">{t('scanner.testPossibleReasons')}:</span> {(row.possibleReasons?.length ? row.possibleReasons : aiMatch?.possibleReasons || []).join('; ')}</p>}
                {(row.precautions?.length > 0 || aiMatch?.foodLifestyleTips?.length > 0 || aiMatch?.precautions?.length > 0) && <p className="mt-1 text-slate-700"><span className="font-semibold">{t('scanner.testPrecautions')}:</span> {(row.precautions?.length ? row.precautions : [...(aiMatch?.foodLifestyleTips || []), ...(aiMatch?.precautions || [])]).join('; ')}</p>}
                <p className="mt-1 text-slate-600"><span className="font-semibold">{t('scanner.doctorLabel')}:</span> {aiMatch?.doctor || row.doctor}</p>
              </div>
            );
          })}
        </div>
      )}

      <Alert type="warning"><p className="font-bold">{t('scanner.generalGuidance')}</p><p className="mt-1 text-sm">{t('scanner.reportFollowUp')}</p>{ai?.doctorAdvice && <p className="mt-2 text-sm">{ai.doctorAdvice}</p>}</Alert>
      <Alert type="danger"><p className="font-bold">{t('scanner.noDiagnosis')}</p><p className="mt-1 text-sm">{ai?.disclaimer || t('scanner.reportDisclaimer')}</p></Alert>
    </div>
  );
}

function specialistForXray(parsed, ai) {
  const type = String(ai?.xrayType || parsed?.xrayType || '').toLowerCase();
  const body = String(ai?.bodyPart || parsed?.bodyPart || '').toLowerCase();
  const suspected = (ai?.suspectedAbnormalities || []).join(' ').toLowerCase();
  const text = `${type} ${body}`;
  if (/dental|tooth|teeth|jaw/.test(text)) return 'Radiologist / Dentist / Oral & Maxillofacial surgeon';
  if (/chest|lung|thorax/.test(text)) {
    if (/heart|cardiac|cardiomegaly/.test(suspected)) return 'Radiologist / Cardiologist';
    if (/lung|pulmonary|opacity|consolidation|effusion/.test(suspected)) return 'Radiologist / Pulmonologist';
    return 'Radiologist / General physician';
  }
  if (/skull|cranium|head/.test(text)) return 'Radiologist / Neurologist / Neurosurgeon';
  if (/neck|cervical/.test(text)) return 'Radiologist / Orthopedic or Spine specialist';
  if (/spine|lumbar|thoracic|vertebra/.test(text)) return 'Radiologist / Orthopedic or Spine specialist';
  if (/fracture|dislocation|subluxation/.test(suspected)) return 'Radiologist / Orthopedic surgeon';
  if (/pelvis|hip/.test(text)) return 'Radiologist / Orthopedic surgeon';
  if (/shoulder|hand|wrist|arm|knee|leg|foot|ankle/.test(text)) return 'Radiologist / Orthopedic surgeon';
  return 'Qualified Radiologist / General physician';
}

function XrayResult({ parsed, t, ai, hasImage }) {
  const p = parsed || {};
  const a = ai || {};
  const typeKey = a.xrayType || p.xrayType || '';
  const typeLabel = typeKey && t(`scanner.xrayType${typeKey.charAt(0).toUpperCase()}${typeKey.slice(1)}`) !== `scanner.xrayType${typeKey.charAt(0).toUpperCase()}${typeKey.slice(1)}`
    ? t(`scanner.xrayType${typeKey.charAt(0).toUpperCase()}${typeKey.slice(1)}`) : (a.xrayType || p.xrayTypeLabel || '');
  const bodyPart = a.bodyPart || p.bodyPart || '';
  const confidence = a.typeConfidence || (typeKey ? 'identified' : 'unclear');
  const confirmedFindings = [...new Set([...(a.confirmedReportFindings || []), ...(p.reportTextPresent ? p.findings || [] : [])])];
  const hasVisualAnalysis = Boolean(a.normalAppearing?.length || a.suspectedAbnormalities?.length || a.simpleExplanation || a.limitations?.length);
  const specialist = a.suggestedSpecialist || specialistForXray(p, a);

  return (
    <div className="space-y-4 text-sm">
      {(typeLabel || bodyPart || a.view || p.view) && (
        <div className="rounded-2xl bg-slate-50 p-4">
          <p className="font-bold">{t('scanner.xrayIdentifiedType')}</p>
          {typeLabel && <p className="mt-1"><span className="font-semibold">{t('scanner.xrayType')}:</span> {typeLabel}</p>}
          {bodyPart && <p className="mt-1"><span className="font-semibold">{t('scanner.xrayBodyPart')}:</span> {bodyPart}</p>}
          {(a.view || p.view) && <p className="mt-1"><span className="font-semibold">{t('scanner.xrayView')}:</span> {a.view || p.view}</p>}
        </div>
      )}
      {confidence !== 'identified' && <Alert type="warning">{t('scanner.xrayNotConfirmed')}</Alert>}
      {!hasVisualAnalysis && <Alert type="warning"><p className="font-bold">{t('scanner.xrayAnalysisUnavailable')}</p><p className="mt-1 text-xs">{t('scanner.xrayDisclaimer')}</p></Alert>}
      {!hasImage && p.reportTextPresent && <Alert type="info">{t('scanner.xrayReportOnly')}</Alert>}
      {a.simpleExplanation && <Alert type="info"><p className="font-bold">{t('scanner.simpleExplanation')}</p><p className="mt-1">{a.simpleExplanation}</p></Alert>}
      <ListBlock title={t('scanner.xrayNormalAppearing')} items={a.normalAppearing} tone="emerald" />
      {(a.suspectedAbnormalities?.length > 0) && <ListBlock title={t('scanner.xraySuspected')} items={a.suspectedAbnormalities} tone="amber" />}
      {(a.possibleProblems?.length > 0) && <ListBlock title={t('scanner.xrayPossibleProblems')} items={a.possibleProblems} tone="amber" />}
      {confirmedFindings.length > 0 && <ListBlock title={t('scanner.xrayConfirmedReport')} items={confirmedFindings} tone="slate" />}
      {(a.limitations?.length > 0) && <ListBlock title={t('scanner.xrayLimitations')} items={a.limitations} tone="amber" />}
      {(a.precautionsAndNextSteps?.length > 0) && <ListBlock title={t('scanner.xrayNextSteps')} items={a.precautionsAndNextSteps} />}
      {a.urgency && <Alert type="danger"><p className="font-bold">{t('scanner.urgentAttention')}</p><p className="mt-1">{a.urgency}</p></Alert>}
      <Alert type="info"><p className="font-bold">{t('scanner.xraySpecialist')}</p><p className="mt-1">{specialist} ({t('scanner.verifyWithDoctor')})</p></Alert>
      <Alert type="warning"><p className="font-bold">{t('scanner.radiologistNote')}</p><p className="mt-1">{ai?.disclaimer || t('scanner.xrayDisclaimer')}</p></Alert>
    </div>
  );
}

function OtherResult({ parsed, t, ai }) {
  const lines = Array.isArray(parsed?.lines) ? parsed.lines : [];
  return (
    <div className="space-y-4 text-sm">
      <Alert type="info"><p className="font-bold">{t('scanner.scanInfo')}</p><p className="mt-1">{t('scanner.docType')}: {t('scanner.otherTitle')}</p></Alert>
      {ai?.summary && <Alert type="info"><p className="font-bold">{t('scanner.simpleExplanation')}</p><p className="mt-1">{ai.summary}</p></Alert>}
      {lines.length > 0 ? (
        <div><p className="font-bold mb-1">{t('scanner.importantFindings')}</p><ul className="list-disc ps-5 space-y-1">{lines.slice(0,12).map((l,i)=><li key={i}>{l}</li>)}</ul></div>
      ) : <p className="text-slate-500">{t('scanner.notFound')}</p>}
      {ai?.nextSteps?.length > 0 && <div><p className="font-bold">{t('scanner.nextSteps')}</p><ul className="mt-1 list-disc ps-5">{ai.nextSteps.map((s,i)=><li key={i}>{s}</li>)}</ul></div>}
      <Alert type="warning"><p className="font-bold">{t('scanner.whenToSeeDoctor')}</p><p className="mt-1">{ai?.doctorAdvice || t('scanner.verifyWithDoctor')}</p></Alert>
      <Alert type="danger">{ai?.disclaimer || t('scanner.medicalDisclaimer')}</Alert>
    </div>
  );
}

export default function ScannerPage() {
  const { t, language } = useTranslation();
  const { user, uploads, refreshHistory, notify, profile } = useApp();
  const assistant = useAssistant();
  const [active, setActive] = useState('food');
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [progress, setProgress] = useState(0);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState(null);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [aiStatus, setAiStatus] = useState('idle');
  const [referenceNote, setReferenceNote] = useState('');
  const [aiConsent, setAiConsent] = useState(false);
  const [showText, setShowText] = useState(false);
  const [barcode, setBarcode] = useState('');
  const [xrayTypeChoice, setXrayTypeChoice] = useState('');
  const [scannedAt, setScannedAt] = useState('');
  const fileRef = useRef(null);

  useEffect(() => () => { if (previewUrl.startsWith('blob:')) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const info = useMemo(() => ({
    food: { title: t('scanner.foodTitle'), text: t('scanner.foodText'), image: IMAGES.packet },
    medicine: { title: t('scanner.medicineTitle'), text: t('scanner.medicineText'), image: IMAGES.medicine },
    xray: { title: t('scanner.xrayTitle'), text: t('scanner.xrayText'), image: IMAGES.xray },
    blood: { title: t('scanner.bloodTitle'), text: t('scanner.bloodText'), image: IMAGES.lab },
    urine: { title: t('scanner.urineTitle'), text: t('scanner.urineText'), image: IMAGES.lab },
    other: { title: t('scanner.otherTitle'), text: t('scanner.otherText'), image: IMAGES.lab },
    report: { title: t('scanner.reportTitle'), text: t('scanner.reportText'), image: IMAGES.lab }, // legacy
  }), [t]);

  function resetScan(nextType = active) {
    setActive(nextType);
    setFile(null);
    setPreviewUrl('');
    setProgress(0);
    setOcrProgress(0);
    setText('');
    setParsed(null);
    setAiAnalysis(null);
    setAiStatus('idle');
    setReferenceNote('');
    setShowText(false);
    setBarcode('');
    setXrayTypeChoice('');
    setScannedAt('');
    if (fileRef.current) fileRef.current.value = '';
  }

  function onFileChange(event) {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (selected.size > 10 * 1024 * 1024) { notify(t('scanner.tooLarge'), 'error'); return; }
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(selected.type)) { notify(t('scanner.wrongType'), 'error'); return; }
    setFile(selected);
    setText('');
    setParsed(null);
    setAiAnalysis(null);
    setAiStatus('idle');
    setReferenceNote('');
    setPreviewUrl(selected.type.startsWith('image/') ? URL.createObjectURL(selected) : '');
  }

  function parseForType(type, value) {
    if (type === 'food') return parseFoodText(value);
    if (type === 'medicine') return parseMedicineText(value);
    if (type === 'xray') return parseXrayText(value);
    if (type === 'blood' || type === 'urine' || type === 'report') return analyzeReportText(value, profile || {}, type);
    if (type === 'other') {
      const report = analyzeReportText(value, profile || {}, 'other');
      const lines = String(value || '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 40);
      return { ...report, raw: String(value || ''), lines };
    }
    return null;
  }

  async function scan() {
    if (!file) return notify(t('validation.fileRequired'), 'error');
    setBusy(true);
    setOcrProgress(0);
    setAiAnalysis(null);
    setAiStatus('idle');
    setReferenceNote('');
    try {
      // Detect printed barcodes from the actual image when supported by the browser.
      let detectedBarcodes = [];
      try {
        detectedBarcodes = await detectBarcodes(file);
      } catch (error) {
        console.warn('[NUTRICARE] barcode detection skipped', error);
      }
      const detectedBarcode = detectedBarcodes[0] || String(barcode || '').replace(/\D/g, '');
      if (detectedBarcode) setBarcode(detectedBarcode);

      // For X-rays, OCR only reads printed film markers or a written radiology report;
      // it is never used to interpret the X-ray image itself.
      let extracted = '';
      try {
        extracted = await extractTextFromFile(file, setOcrProgress);
      } catch (error) {
        console.warn('[NUTRICARE] OCR unavailable', error);
        if (active !== 'xray') notify(t('scanner.ocrFailed'), 'error');
      }
      setText(extracted);
      const localParsed = parseForType(active, extracted);
      const enriched = await enrichWithReferences(active, localParsed, extracted, detectedBarcode);
      setParsed(enriched.parsed);
      if (enriched.analysis) setAiAnalysis(enriched.analysis);
      setReferenceNote(enriched.referenceNote);
      setScannedAt(new Date().toISOString());
      if (!String(extracted || '').trim() && !detectedBarcode && active !== 'xray') setShowText(true);

      // Optional secure AI analysis (consent + Firebase-auth required). Local parsing remains the fallback.
      if (aiConsent) {
        if (!firebaseReady || !user || user?.isAnonymous) {
          setAiStatus('auth');
        } else {
          setAiStatus('loading');
          try {
            const shouldSendImage = file.type.startsWith('image/');
            const imageDataUrl = shouldSendImage ? await makeImageDataUrl(file, active === 'xray' ? 1600 : 1280).catch(() => '') : '';
            const ai = await analyzeScanWithAI({
              type: active,
              language,
              extractedText: extracted,
              imageDataUrl,
              profile: {
                barcode: detectedBarcode || undefined,
                age: profile?.age,
                gender: profile?.gender,
                allergies: profile?.allergies,
                conditions: profile?.conditions,
                dietPreference: profile?.dietPreference,
                xrayType: active === 'xray' ? (xrayTypeChoice || localParsed?.xrayType || '') : undefined,
              },
              consent: true,
            });
            if (ai.ok && ai.analysis) {
              setAiAnalysis(ai.analysis);
              setAiStatus('ok');
            } else {
              if (ai.reason === 'not_configured' || ai.reason === 'auth_not_configured' || ai.reason === 'network_error' || ai.reason === 'server_error' || ai.reason === 'invalid_ai_response') {
                setAiStatus(active === 'xray' ? 'xrayUnavailable' : 'unavailable');
              } else if (ai.reason === 'auth_required' || ai.reason === 'invalid_auth') {
                setAiStatus('auth');
              } else {
                setAiStatus(active === 'xray' ? 'xrayUnavailable' : 'fallback');
              }
            }
          } catch (error) {
            console.warn('[NUTRICARE] AI scan analysis unavailable', error);
            setAiStatus(active === 'xray' ? 'xrayUnavailable' : 'fallback');
          }
        }
      } else {
        setAiStatus(active === 'xray' ? 'xrayUnavailable' : 'consent');
      }
    } finally {
      setBusy(false);
    }
  }

  function loadDemo() {
    const sample = DEMO_TEXT[active] || '';
    setText(sample);
    setParsed(parseForType(active, sample));
    setAiAnalysis(null);
    setAiStatus('idle');
    setReferenceNote('');
    setScannedAt(new Date().toISOString());
    notify(t('scanner.demoSampleLoaded'));
  }

  async function reanalyzeEditedText() {
    const value = String(text || '').trim();
    if (!value) return notify(t('validation.fileRequired'), 'error');
    const localParsed = parseForType(active, value);
    const enriched = await enrichWithReferences(active, localParsed, value, barcode);
    setParsed(enriched.parsed);
    setAiAnalysis(enriched.analysis);
    setReferenceNote(enriched.referenceNote);
    setAiStatus('idle');
    setScannedAt(new Date().toISOString());
    notify(t('scanner.reviewNote'));
  }

  async function save() {
    if (!file && !text && !parsed) return notify(t('validation.fileRequired'), 'error');
    setBusy(true);
    setProgress(0);
    try {
      let meta = { fileName: 'scan-result', fileSize: 0, mimeType: '', type: active, path: null, previewUrl: null, downloadUrl: null, storage: 'local' };
      if (file) {
        try {
          meta = await uploadScanFile(user, file, active, setProgress);
        } catch (uploadError) {
          // Storage may be unavailable (no Blaze / rules). Fall back to local metadata-only save.
          console.warn('[NUTRICARE] File upload unavailable, saving metadata only.', uploadError);
          meta = { fileName: file.name, fileSize: file.size, mimeType: file.type, type: active, path: null, previewUrl: null, downloadUrl: null, storage: 'local' };
        }
      }
      await saveUpload(user, {
        type: active,
        fileName: meta.fileName,
        fileSize: meta.fileSize,
        mimeType: meta.mimeType,
        path: meta.path || null,
        storage: meta.storage || (meta.path ? 'firebase' : 'local'),
        previewUrl: null,
        downloadUrl: null,
        extractedText: text,
        parsed: parsed || null,
        aiAnalysis: aiAnalysis || null,
        barcode: barcode || null,
        xrayTypeChoice: xrayTypeChoice || null,
      });
      await refreshHistory(user);
      notify(t('scanner.saved'));
      resetScan(active);
    } catch (error) {
      console.error(error);
      notify(t('scanner.uploadFailed'), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(record) {
    setBusy(true);
    try {
      await deleteScanFile(record);
      await deleteUpload(user, record.id);
      revokeScanPreview(record);
      await refreshHistory(user);
      notify(t('scanner.deleted'));
    } catch (error) {
      notify(t('common.error'), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function detectBarcode() {
    if (!('BarcodeDetector' in window)) return notify(t('scanner.barcodeNotFound'), 'error');
    if (!file || !file.type.startsWith('image/')) return notify(t('validation.fileRequired'), 'error');
    try {
      const detector = new window.BarcodeDetector();
      const bitmap = await createImageBitmap(file);
      const codes = await detector.detect(bitmap);
      if (codes[0]?.rawValue) { setBarcode(codes[0].rawValue); notify(`${t('scanner.barcodeResult')}: ${codes[0].rawValue}`); }
      else notify(t('scanner.barcodeNotFound'), 'error');
    } catch (error) {
      notify(t('scanner.barcodeNotFound'), 'error');
    }
  }

  // Voice handler: select scan type by spoken command (keeps existing voice system intact).
  useEffect(() => {
    if (!assistant?.enabled) return undefined;
    return assistant.registerHandler?.('/scanner', {
      suppressAutoExplain: false,
      onUserText: async (textInput, intent) => {
        const n = String(textInput || '').toLowerCase();
        const pick = (keys) => keys.some((k) => n.includes(k));
        if (pick(['food', 'grocery', 'packet', 'label', 'nutrition'])) { resetScan('food'); assistant.say(t('scanner.foodTitle')); return true; }
        if (pick(['medicine', 'tablet', 'capsule', 'syrup', 'ointment', 'cream', 'spray', 'drop'])) { resetScan('medicine'); assistant.say(t('scanner.medicineTitle')); return true; }
        if (pick(['xray', 'x-ray', 'radiology'])) { resetScan('xray'); assistant.say(t('scanner.xrayTitle')); return true; }
        if (pick(['blood test', 'blood report', 'cbc', 'hemoglobin', 'haemoglobin', 'lipid', 'thyroid'])) { resetScan('blood'); assistant.say(t('scanner.bloodTitle')); return true; }
        if (pick(['urine test', 'urine report', 'urinalysis', 'urine'])) { resetScan('urine'); assistant.say(t('scanner.urineTitle')); return true; }
        if (pick(['other medical', 'medical test', 'lab report', 'report'])) { resetScan('other'); assistant.say(t('scanner.otherTitle')); return true; }
        if (intent?.type === 'repeat') { assistant.say([t('assistant.explainScanner'), t('assistant.scannerAskType')].join(' ')); return true; }
        return false;
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant?.enabled, assistant?.registerHandler, t]);

  const activeInfo = info[active] || info.food;

  return (
    <div className="space-y-8">
      <SectionHeading title={t('scanner.title')} subtitle={t('scanner.subtitle')} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {SCANNER_TYPES.map((item) => (
          <button key={item.id} type="button" onClick={() => resetScan(item.id)} className={`card card-hover overflow-hidden text-start ${active === item.id ? 'ring-4 ring-brand-200 border-brand-400' : ''}`}>
            <SmartImage src={IMAGES[item.imageKey]} fallback={IMAGES[item.fallbackKey]} alt={t(`scanner.${item.id}Title`)} className="h-32" />
            <div className="p-4">
              <p className="font-bold text-ink-900">{t(`scanner.${item.id}Title`)}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{t(`scanner.${item.id}Text`)}</p>
            </div>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <CardShell title={activeInfo.title} subtitle={activeInfo.text}>
          <div className="space-y-4">
            <div className="rounded-2xl border border-dashed border-brand-300 bg-brand-50/40 p-4">
              <label className="label" htmlFor="scan-file">{t('scanner.uploadLabel')}</label>
              <input ref={fileRef} id="scan-file" type="file" className="input file:min-h-10 file:me-3 file:max-w-full file:rounded-full file:border-0 file:bg-brand-600 file:px-4 file:text-xs file:font-bold file:text-white file:hover:bg-brand-700" accept="image/jpeg,image/png,application/pdf" onChange={onFileChange} />
              <p className="mt-2 text-xs text-slate-500">{t('scanner.uploadHint')}</p>
            </div>

            {previewUrl && <SmartImage src={previewUrl} fallback={IMAGES.scanFallback} alt={t('scanner.preview')} className="max-h-72 rounded-2xl border border-brand-100" imgClassName="object-contain bg-white" />}
            {file && !previewUrl && (
              <div className="flex min-w-0 items-center gap-3 rounded-2xl bg-slate-50 p-4 text-sm">
                <FileText className="shrink-0 text-brand-600" /> <div className="min-w-0"><p className="break-all font-bold">{file.name}</p><p className="text-slate-500">{formatBytes(file.size)}</p></div>
              </div>
            )}

            {active === 'xray' && (
              <div className="rounded-2xl bg-slate-50 p-4">
                <label className="label" htmlFor="xray-type">{t('scanner.xrayTypeSelect')}</label>
                <select id="xray-type" className="input mt-1" value={xrayTypeChoice} onChange={(e) => setXrayTypeChoice(e.target.value)}>
                  <option value="">{t('scanner.xrayTypeAuto')}</option>
                  {XRAY_TYPES.map((key) => (
                    <option key={key} value={key}>{t(`scanner.xrayType${key.charAt(0).toUpperCase()}${key.slice(1)}`)}</option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-slate-500">{t('scanner.xrayTypeHint')}</p>
              </div>
            )}

            {active === 'food' && (
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-sm font-bold text-ink-900">{t('scanner.barcodeTitle')}</p>
                <p className="mt-1 text-xs text-slate-600">{t('scanner.barcodeHint')}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={detectBarcode} className="btn-secondary px-4 py-2 text-xs"><Camera size={15} /> {t('scanner.barcodeStart')}</button>
                  <input className="input w-full min-w-0 max-w-xs" value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder={t('scanner.manualPlaceholder')} aria-label={t('scanner.manualLabel')} />
                </div>
              </div>
            )}

            <label className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-sm text-slate-700">
              <input type="checkbox" className="mt-1" checked={aiConsent} onChange={(e) => setAiConsent(e.target.checked)} />
              <span>
                <span className="font-semibold text-ink-900">{t('scanner.aiConsentLabel')}</span>
                <span className="mt-1 block text-xs text-slate-500">{active === 'xray' ? t('scanner.xrayAiConsentText') : t('scanner.aiConsentText')}</span>
              </span>
            </label>

            {ocrProgress > 0 && ocrProgress < 100 && <ProgressBar value={ocrProgress} label={active === 'xray' ? t('scanner.xrayReadingMarkers') : t('scanner.scanning')} />}
            {progress > 0 && progress < 100 && <ProgressBar value={progress} label={t('scanner.uploadProgress')} />}
            <AiStatus status={aiStatus} t={t} />
            {!busy && referenceNote && (
              <Alert type="info" className="mt-3 text-xs">
                <p className="font-semibold">{t('scanner.referenceUsed')}</p>
                <p className="mt-1">{referenceNote}</p>
              </Alert>
            )}

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={scan} disabled={busy || !file} className="btn-primary"><ScanLine size={16} /> {active === 'xray' ? t('scanner.xrayAnalyzeButton') : t('scanner.scanButton')}</button>
              <button type="button" onClick={save} disabled={busy || !file} className="btn-secondary"><UploadCloud size={16} /> {t('scanner.save')}</button>
              <button type="button" onClick={loadDemo} className="btn-secondary">{t('scanner.ocrDemoButton')}</button>
              <button type="button" onClick={() => resetScan(active)} className="btn-ghost text-slate-600"><X size={16} /> {t('scanner.clear')}</button>
            </div>

            {active === 'xray' && <Alert type="warning"><strong>{t('scanner.radiologistNote')}</strong><p className="mt-1">{t('scanner.xrayDisclaimer')}</p></Alert>}
            {active === 'medicine' && <Alert type="warning"><p className="font-bold">{t('scanner.medicineSafety')}</p><p className="mt-1 text-sm">{t('scanner.medicineDisclaimer')}</p></Alert>}
            {(active === 'report' || active === 'blood' || active === 'urine' || active === 'other') && <Alert type="warning">{t('scanner.reviewNote')}</Alert>}
            {active === 'food' && <Alert type="info" className="text-xs">{t('scanner.foodDisclaimer')}</Alert>}
            <Alert type="info" className="text-xs">{t('scanner.privacyNote')}</Alert>
          </div>
        </CardShell>

        <CardShell title={t('scanner.extractedTitle')} subtitle={t('scanner.reviewNote')}>
          {scannedAt && <p className="mb-3 text-xs font-semibold text-slate-500">{t('history.dateLabel')}: {formatDate(scannedAt, language)}</p>}
          {busy && <Spinner label={aiStatus === 'loading' ? t('scanner.aiLoading') : t('scanner.scanning')} />}
          {!busy && !text && !parsed && !aiAnalysis && (
            <div className="space-y-2 text-sm text-slate-500">
              <p>{t('scanner.notFound')}</p>
              <p className="text-xs">{t('scanner.manualEntryNote')}</p>
            </div>
          )}
          {!busy && file && !String(text || '').trim() && active !== 'xray' && (
            <Alert type="warning" className="mt-3">
              <p className="font-semibold">{t('scanner.noReadableText')}</p>
              <p className="mt-1 text-xs">{t('scanner.noReadableTextHint')}</p>
            </Alert>
          )}
          {!busy && (text || parsed) && (
            <div className="mb-4 flex flex-wrap gap-2">
              <button type="button" className="btn-secondary px-4 py-2 text-xs" onClick={() => {
                const parts = [activeInfo.title];
                if ((active === 'report' || active === 'blood' || active === 'urine' || (active === 'other' && parsed?.rows?.length)) && parsed?.rows) {
                  const abnormal = parsed.rows.filter((r) => ['low','high','critical'].includes(r.status));
                  parts.push(`${t('scanner.totalTests')}: ${parsed.rows.length}. ${t('scanner.abnormalCount')}: ${abnormal.length}.`);
                  abnormal.slice(0, 5).forEach((r) => parts.push(`${r.test}: ${t('scanner.' + r.status)}. ${r.advice || ''}`));
                  if (aiAnalysis?.plainLanguageSummary) parts.push(aiAnalysis.plainLanguageSummary);
                  parts.push(t('scanner.reportDisclaimer'));
                } else if (active === 'medicine' && (parsed || aiAnalysis)) {
                  parts.push([aiAnalysis?.brandName || parsed?.name, aiAnalysis?.genericName || parsed?.generic, aiAnalysis?.strength || parsed?.strength, aiAnalysis?.form || parsed?.form].filter(Boolean).join(' '));
                  if (aiAnalysis?.whatItIs) parts.push(aiAnalysis.whatItIs);
                  (aiAnalysis?.usedFor || []).slice(0, 3).forEach((u) => parts.push(u));
                  if (aiAnalysis?.summary) parts.push(aiAnalysis.summary);
                  parts.push(t('scanner.medicineDisclaimer'));
                } else if (active === 'food' && (parsed || aiAnalysis)) {
                  parts.push([aiAnalysis?.productName || parsed?.name, parsed?.nutritionBasis, parsed?.ingredients].filter(Boolean).join('. '));
                  (parsed?.warnings || []).forEach((w) => parts.push(t('scanner.' + w) || w));
                  (aiAnalysis?.whatGoodFor || []).slice(0, 3).forEach((u) => parts.push(u));
                  if (aiAnalysis?.finalSummary || aiAnalysis?.summary) parts.push(aiAnalysis.finalSummary || aiAnalysis.summary);
                  parts.push(t('scanner.foodDisclaimer'));
                } else if (active === 'xray' && (parsed || aiAnalysis)) {
                  parts.push([t('scanner.xrayIdentifiedType'), aiAnalysis?.xrayType || parsed?.xrayTypeLabel, aiAnalysis?.bodyPart || parsed?.bodyPart].filter(Boolean).join(' '));
                  (aiAnalysis?.normalAppearing || []).slice(0, 3).forEach((f) => parts.push(f));
                  (aiAnalysis?.suspectedAbnormalities || []).slice(0, 3).forEach((f) => parts.push(f));
                  if (aiAnalysis?.simpleExplanation) parts.push(aiAnalysis.simpleExplanation);
                  parts.push(t('scanner.xrayDisclaimerShort'));
                } else if (text) {
                  parts.push(text.slice(0, 300));
                }
                assistant?.speak?.(parts.filter(Boolean).join('. '), { notifyUnsupported: true });
              }}>{t('assistant.readPage')}</button>
            </div>
          )}

          {active === 'food' && (parsed || aiAnalysis) && <FoodResult result={parsed} t={t} ai={aiAnalysis} />}
          {active === 'medicine' && (parsed || aiAnalysis) && <MedicineResult result={parsed} t={t} ai={aiAnalysis} />}
          {active === 'xray' && (parsed || text || aiAnalysis) && <XrayResult parsed={parsed} t={t} ai={aiAnalysis} hasImage={Boolean(file?.type?.startsWith('image/'))} />}
          {(active === 'blood' || active === 'urine' || active === 'report' || (active === 'other' && (parsed?.rows?.length > 0 || aiAnalysis?.parameters?.length > 0))) && <ReportResult parsed={parsed} t={t} ai={aiAnalysis} />}
          {active === 'other' && !(parsed?.rows?.length > 0 || aiAnalysis?.parameters?.length > 0) && (parsed || text || aiAnalysis) && <OtherResult parsed={parsed} t={t} ai={aiAnalysis} />}

          {(text || parsed) && (
            <div className="mt-4 rounded-2xl border border-brand-100 bg-white p-4">
              <p className="text-sm font-bold text-ink-900">{t('scanner.whatScanned')}</p>
              <p className="mt-1 text-sm text-slate-700">{activeInfo.title}{file?.name ? ` — ${file.name}` : ''}</p>
              <p className="mt-3 text-sm font-bold text-ink-900">{t('scanner.nextSteps')}</p>
              <ul className="mt-1 list-disc ps-5 text-sm text-slate-700">
                <li>{t('scanner.verifyWithDoctor')}</li>
                <li>{t('scanner.reviewNote')}</li>
              </ul>
            </div>
          )}

          {text && (
            <div className="mt-4">
              <button type="button" onClick={() => setShowText((v) => !v)} className="text-sm font-bold text-brand-700 hover:underline">
                {showText ? t('scanner.hideText') : t('scanner.showText')}
              </button>
              {showText && (
                <div className="mt-2 space-y-2">
                  <p className="text-xs text-slate-500">{t('scanner.editTextHint')}</p>
                  <textarea className="input min-h-[180px] text-xs" value={text} onChange={(e) => setText(e.target.value)} aria-label={t('scanner.editText')} />
                  <button type="button" onClick={reanalyzeEditedText} className="btn-secondary px-4 py-2 text-xs">{t('scanner.reanalyze')}</button>
                </div>
              )}
            </div>
          )}
        </CardShell>
      </div>

      <section className="card p-5 sm:p-6">
        <h2 className="text-lg font-extrabold text-ink-900">{t('scanner.historyTitle')}</h2>
        {uploads.length === 0 ? (
          <EmptyState icon={ScanLine} title={t('scanner.emptyHistory')} className="mt-4" />
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {uploads.map((item) => (
              <article key={item.id} className="rounded-2xl border border-brand-100 p-4">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wide text-brand-600">{t(`scanner.${item.type}Title`) || item.type}</p>
                    <p className="mt-1 font-bold text-ink-900 break-all">{item.fileName}</p>
                    <p className="text-xs text-slate-500">{formatDate(item.createdAt, language)} · {formatBytes(item.fileSize)}</p>
                  </div>
                  <button type="button" onClick={() => remove(item)} className="shrink-0 rounded-full p-3 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={t('scanner.delete')}>
                    <Trash2 size={16} />
                  </button>
                </div>
                {item.extractedText && <p className="mt-3 line-clamp-3 text-xs text-slate-600">{item.extractedText}</p>}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
