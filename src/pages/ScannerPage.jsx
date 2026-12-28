import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, FileText, ScanLine, Trash2, UploadCloud, X } from 'lucide-react';
import SmartImage from '../components/SmartImage';
import { Alert, EmptyState, ProgressBar, SectionHeading, Spinner } from '../components/UI';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { IMAGES } from '../data/images';
import { SCANNER_TYPES, XRAY_TYPES } from '../data/sectors';
import { extractTextFromFile, parseFoodText, analyzeReportText, parseXrayText, parseMedicineText } from '../services/ocrService';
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
  report: 'Hemoglobin 10.8 g/dL (12-16)\nRBC 4.1 million/uL (4.0-5.5)\nWBC 12500 cells/uL (4000-11000)\nPlatelet Count 180000 /uL (150000-450000)\nHematocrit 34 % (36-48)\nMCV 74 fL (80-100)\nMCH 24 pg (27-33)\nMCHC 30 g/dL (32-36)\nFasting Glucose 118 mg/dL (70-100)\nHbA1c 6.2 % (4.0-5.6)\nCreatinine 1.0 mg/dL (0.6-1.3)\nALT 42 U/L (7-56)\nFerritin 12 ng/mL (20-250)\nVitamin B12 320 pg/mL (200-900)',
  other: 'Discharge Summary\nDiagnosis: Mild dehydration\nAdvice: Oral fluids, ORS, rest.\nFollow up if symptoms worsen or fever persists.',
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
  const brand = r.brand || ai?.brandName || '';
  const productName = ai?.productName || r.name || '';
  const ingredients = r.ingredients || ai?.ingredients || '';
  const additives = [...new Set([...(r.additives || []), ...(ai?.additivesOrPreservatives || [])])];
  const allergens = [...new Set([...(r.allergens || []), ...(ai?.allergens || [])])];
  const caution = [...(r.cautionIngredients || []), ...(ai?.cautionIngredients || [])];
  const alternatives = [...new Set([...(r.healthierAlternatives || []), ...(ai?.healthierAlternatives || [])])];
  const expiry = r.expiry || ai?.expiryDate || '';
  const storage = r.storage || ai?.storage || '';
  const suitabilityKey = ai?.suitability || r.suitability || '';
  const suitabilityLabel = suitabilityKey && t(`scanner.${suitabilityKey}`) !== `scanner.${suitabilityKey}` ? t(`scanner.${suitabilityKey}`) : suitabilityKey;
  const unclear = (ai?.unclear?.length > 0) || r.isUnclear || (rows.length === 0 && !ingredients && !productName);

  return (
    <div className="space-y-4">
      {unclear && <Alert type="warning"><p className="font-bold">{t('scanner.uploadClearerImage')}</p><p className="mt-1 text-xs">{t('scanner.notVisible')}</p></Alert>}
      {(productName || brand) && (
        <div className="rounded-2xl bg-slate-50 p-4 text-sm">
          {productName && <p><span className="font-bold">{t('scanner.productName')}:</span> {productName}</p>}
          {brand && <p className="mt-1"><span className="font-bold">{t('scanner.brandName')}:</span> {brand}</p>}
        </div>
      )}
      {ingredients && <p className="text-sm leading-relaxed"><span className="font-bold">{t('scanner.ingredients')}:</span> {ingredients}</p>}
      {rows.length > 0 && (
        <div>
          <p className="text-sm font-bold text-ink-900">
            {t('scanner.nutrition')}{basis ? ` — ${t('scanner.nutritionBasis')}: ${basis}` : ''}
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {rows.map(([label, value]) => (
              <div key={label} className="flex justify-between rounded-xl bg-brand-50 px-3 py-2 text-sm">
                <span className="font-semibold text-slate-600">{label}</span>
                <span className="font-bold text-ink-900">{value}</span>
              </div>
            ))}
          </div>
          {!basis && <p className="mt-1 text-xs text-slate-500">{t('scanner.notVisible')}</p>}
        </div>
      )}
      {(allergens.length > 0 || r.allergenText) && (
        <Alert type="warning">
          <p className="font-bold">{t('scanner.allergens')}</p>
          <p className="mt-1 text-sm">{r.allergenText || allergens.join(', ')}</p>
          {r.mayContain?.length > 0 && <p className="mt-1 text-xs">{t('scanner.mayContain')}: {r.mayContain.join(', ')}</p>}
        </Alert>
      )}
      {additives.length > 0 && <ListBlock title={t('scanner.additives')} items={additives} tone="amber" />}
      {caution.length > 0 && <ListBlock title={t('scanner.cautionIngredients')} items={caution} tone="amber" />}
      {(expiry || storage) && (
        <div className="rounded-2xl bg-slate-50 p-4 text-sm">
          <p className="font-bold">{t('scanner.expiryStorage')}</p>
          {expiry && <p className="mt-1"><span className="font-semibold">{t('scanner.expiryDate')}:</span> {expiry}</p>}
          {storage && <p className="mt-1"><span className="font-semibold">{t('scanner.storage')}:</span> {storage}</p>}
        </div>
      )}
      {suitabilityLabel && <Alert type="info"><p className="font-bold">{t('scanner.suitability')}</p><p className="mt-1 text-sm">{suitabilityLabel}</p></Alert>}
      {alternatives.length > 0 && <ListBlock title={t('scanner.healthierAlternatives')} items={alternatives} tone="emerald" />}
      {ai?.unclear?.length > 0 && <ListBlock title={t('scanner.notVisible')} items={ai.unclear} tone="slate" />}
      <Alert type="info"><p className="font-bold">{t('scanner.simpleExplanation')}</p><p className="mt-1 text-sm">{ai?.summary || (rows.length || ingredients ? t('scanner.foodDisclaimer') : t('scanner.notFound'))}</p></Alert>
    </div>
  );
}

function MedicineResult({ result, t, ai }) {
  if (!result && !ai) return null;
  const r = result || {};
  const a = ai || {};
  const fields = [
    [t('scanner.brandName'), a.brandName || r.name],
    [t('scanner.genericName'), a.genericName || r.generic],
    [t('scanner.strength'), a.strength || r.strength],
    [t('scanner.medicineType'), a.form || r.form],
    [t('scanner.commonUse'), (a.commonUses || []).join(', ') || r.purpose],
    [t('scanner.meaning'), a.howItWorks],
    [t('scanner.sideEffects'), (a.commonSideEffects || []).join(', ')],
    [t('scanner.storage'), a.storage || r.storage],
    [t('scanner.expiryDate'), a.expiryDate || r.expiry],
    [t('scanner.manufactureDate'), a.manufactureDate || r.mfg],
    [t('scanner.prescriptionOnly'), a.prescriptionStatus || r.schedule],
    [t('scanner.allergens'), (a.allergyWarnings || []).join(', ') || r.allergens],
    [t('scanner.warnings'), (a.precautions || []).join('; ') || r.warningText],
  ].filter(([, v]) => v && String(v).trim());
  const expiryValue = String(a.expiryDate || r.expiry || '');
  const expiryYear = Number((expiryValue.match(/20\d{2}/) || [])[0]);
  const expired = r.expired === true || Boolean(expiryYear && expiryYear < new Date().getFullYear());
  return (
    <div className="space-y-4 text-sm">
      {a.summary && <Alert type="info"><p className="font-bold">{t('scanner.simpleExplanation')}</p><p className="mt-1">{a.summary}</p></Alert>}
      {(r.isUnclear || a.unclear?.length > 0) && <Alert type="warning"><p className="font-bold">{t('scanner.uploadClearerImage')}</p>{a.unclear?.length > 0 && <ul className="mt-2 list-disc ps-5">{a.unclear.map((u, i) => <li key={i}>{u}</li>)}</ul>}</Alert>}
      {fields.length === 0 ? <p className="text-slate-500">{t('scanner.notFound')}</p> : (
        <div className="grid gap-2">
          {fields.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-slate-50 px-3 py-2">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
              <p className="mt-1 text-slate-800">{value}</p>
            </div>
          ))}
        </div>
      )}
      {a.ageWarnings?.length > 0 && <Alert type="warning"><p className="font-bold">{t('scanner.precautions')}</p><ul className="mt-2 list-disc ps-5">{a.ageWarnings.map((w, i) => <li key={i}>{w}</li>)}</ul></Alert>}
      {(expired || a.expiredConcern) && <Alert type="danger"><p className="font-bold">{t('scanner.expiredWarning')}</p>{a.expiredConcern && <p className="mt-1">{a.expiredConcern}</p>}</Alert>}
      <Alert type="warning"><p className="font-bold">{t('scanner.medicineSafety')}</p><p className="mt-1">{t('scanner.medicineDisclaimer')}</p></Alert>
      <Alert type="info">{t('scanner.consultDoctorMedicine')}</Alert>
    </div>
  );
}

function ReportResult({ parsed, t, ai }) {
  const rows = Array.isArray(parsed?.rows) ? parsed.rows : (Array.isArray(parsed) ? parsed : []);
  const abnormal = rows.filter((r) => ['low', 'high', 'critical'].includes(r.status));
  const critical = rows.filter((r) => r.status === 'critical');
  if (!rows.length && !ai) return <p className="text-sm text-slate-500">{t('scanner.notFound')}</p>;
  const category = parsed?.category || ai?.reportCategory || '';
  const categoryLabel = category && t(`scanner.reportCategory${category.charAt(0).toUpperCase()}${category.slice(1)}`) !== `scanner.reportCategory${category.charAt(0).toUpperCase()}${category.slice(1)}`
    ? t(`scanner.reportCategory${category.charAt(0).toUpperCase()}${category.slice(1)}`) : '';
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
                <td className="py-2 text-slate-600">{row.meaning || ''}</td>
              </tr>
            ))}</tbody>
          </table>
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
            const aiMatch = (ai?.abnormalFindings || []).find((f) => f.test && row.test.toLowerCase().includes(String(f.test).toLowerCase().slice(0, 4)));
            return (
              <div key={i} className="rounded-2xl border border-amber-100 bg-amber-50/50 p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2"><span className="font-bold text-ink-900">{row.test}</span><StatusBadge status={row.status} t={t} /></div>
                <p className="mt-1 text-slate-700"><span className="font-semibold">{t('scanner.advice')}:</span> {row.advice}</p>
                {aiMatch?.whatItMayMean && <p className="mt-1 text-slate-700"><span className="font-semibold">{t('scanner.meaning')}:</span> {aiMatch.whatItMayMean}</p>}
                {aiMatch?.foodLifestyleTips?.length > 0 && <p className="mt-1 text-slate-700"><span className="font-semibold">{t('scanner.recommendedFood')}:</span> {aiMatch.foodLifestyleTips.join(' ')}</p>}
                <p className="mt-1 text-slate-600"><span className="font-semibold">{t('scanner.doctorLabel')}:</span> {aiMatch?.doctor || row.doctor}</p>
              </div>
            );
          })}
        </div>
      )}

      <Alert type="warning"><p className="font-bold">{t('scanner.generalGuidance')}</p><p className="mt-1 text-sm">{t('scanner.precautions')}: {t('suggestions.hydrationTip')} {t('report.nextStep2')}</p>{ai?.doctorAdvice && <p className="mt-2 text-sm">{ai.doctorAdvice}</p>}</Alert>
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
      {confirmedFindings.length > 0 && <ListBlock title={t('scanner.xrayConfirmedReport')} items={confirmedFindings} tone="slate" />}
      {(a.limitations?.length > 0) && <ListBlock title={t('scanner.xrayLimitations')} items={a.limitations} tone="amber" />}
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
    report: { title: t('scanner.reportTitle'), text: t('scanner.reportText'), image: IMAGES.lab },
    other: { title: t('scanner.otherTitle'), text: t('scanner.otherText'), image: IMAGES.lab },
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
    setPreviewUrl(selected.type.startsWith('image/') ? URL.createObjectURL(selected) : '');
  }

  function parseForType(type, value) {
    if (type === 'food') return parseFoodText(value);
    if (type === 'medicine') return parseMedicineText(value);
    if (type === 'xray') return parseXrayText(value);
    if (type === 'report') return analyzeReportText(value, profile || {});
    if (type === 'other') return { raw: String(value || ''), lines: String(value || '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 40) };
    return null;
  }

  async function scan() {
    if (!file) return notify(t('validation.fileRequired'), 'error');
    setBusy(true);
    setOcrProgress(0);
    setAiAnalysis(null);
    setAiStatus('idle');
    try {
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
      setParsed(localParsed);
      setScannedAt(new Date().toISOString());

      // Optional secure AI analysis (consent + Firebase-auth required). Local parsing remains the fallback.
      if (aiConsent) {
        if (!firebaseReady || !user || user?.isAnonymous) {
          setAiStatus('auth');
        } else {
          setAiStatus('loading');
          try {
            const shouldSendImage = file.type.startsWith('image/') && (
              active === 'xray' || active === 'medicine' || active === 'food' || extracted.trim().length < 60
            );
            const imageDataUrl = shouldSendImage ? await makeImageDataUrl(file, active === 'xray' ? 1600 : 1280).catch(() => '') : '';
            const ai = await analyzeScanWithAI({
              type: active,
              language,
              extractedText: extracted,
              imageDataUrl,
              profile: {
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
              setAiStatus(active === 'xray' ? 'xrayUnavailable' :
                ai.reason === 'auth_required' || ai.reason === 'invalid_auth' ? 'auth' : 'fallback');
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
    setScannedAt(new Date().toISOString());
    notify(t('scanner.demoSampleLoaded'));
  }

  function reanalyzeEditedText() {
    const value = String(text || '').trim();
    if (!value) return notify(t('validation.fileRequired'), 'error');
    setParsed(parseForType(active, value));
    setAiAnalysis(null);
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
        if (pick(['report', 'blood test', 'urine test', 'lab', 'cbc'])) { resetScan('report'); assistant.say(t('scanner.reportTitle')); return true; }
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

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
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

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={scan} disabled={busy || !file} className="btn-primary"><ScanLine size={16} /> {active === 'xray' ? t('scanner.xrayAnalyzeButton') : t('scanner.scanButton')}</button>
              <button type="button" onClick={save} disabled={busy || !file} className="btn-secondary"><UploadCloud size={16} /> {t('scanner.save')}</button>
              <button type="button" onClick={loadDemo} className="btn-secondary">{t('scanner.ocrDemoButton')}</button>
              <button type="button" onClick={() => resetScan(active)} className="btn-ghost text-slate-600"><X size={16} /> {t('scanner.clear')}</button>
            </div>

            {active === 'xray' && <Alert type="warning"><strong>{t('scanner.radiologistNote')}</strong><p className="mt-1">{t('scanner.xrayDisclaimer')}</p></Alert>}
            {active === 'medicine' && <Alert type="warning"><p className="font-bold">{t('scanner.medicineSafety')}</p><p className="mt-1 text-sm">{t('scanner.medicineDisclaimer')}</p></Alert>}
            {active === 'report' && <Alert type="warning">{t('scanner.reviewNote')}</Alert>}
            {active === 'food' && <Alert type="info" className="text-xs">{t('scanner.foodDisclaimer')}</Alert>}
            <Alert type="info" className="text-xs">{t('scanner.privacyNote')}</Alert>
          </div>
        </CardShell>

        <CardShell title={t('scanner.extractedTitle')} subtitle={t('scanner.reviewNote')}>
          {scannedAt && <p className="mb-3 text-xs font-semibold text-slate-500">{t('history.date')}: {formatDate(scannedAt, language)}</p>}
          {busy && <Spinner label={aiStatus === 'loading' ? t('scanner.aiLoading') : t('scanner.scanning')} />}
          {!busy && !text && !parsed && <p className="text-sm text-slate-500">{t('scanner.notFound')}</p>}
          {!busy && (text || parsed) && (
            <div className="mb-4 flex flex-wrap gap-2">
              <button type="button" className="btn-secondary px-4 py-2 text-xs" onClick={() => {
                const parts = [activeInfo.title];
                if (active === 'report' && parsed?.rows) {
                  const abnormal = parsed.rows.filter((r) => ['low','high','critical'].includes(r.status));
                  parts.push(`${t('scanner.totalTests')}: ${parsed.rows.length}. ${t('scanner.abnormalCount')}: ${abnormal.length}.`);
                  abnormal.slice(0, 5).forEach((r) => parts.push(`${r.test}: ${t('scanner.' + r.status)}. ${r.advice || ''}`));
                  if (aiAnalysis?.plainLanguageSummary) parts.push(aiAnalysis.plainLanguageSummary);
                  parts.push(t('scanner.reportDisclaimer'));
                } else if (active === 'medicine' && (parsed || aiAnalysis)) {
                  parts.push([aiAnalysis?.brandName || parsed?.name, aiAnalysis?.genericName || parsed?.generic, aiAnalysis?.strength || parsed?.strength, aiAnalysis?.form || parsed?.form].filter(Boolean).join(' '));
                  if (aiAnalysis?.summary) parts.push(aiAnalysis.summary);
                  parts.push(t('scanner.medicineDisclaimer'));
                } else if (active === 'food' && (parsed || aiAnalysis)) {
                  parts.push([aiAnalysis?.productName || parsed?.name, parsed?.nutritionBasis, parsed?.ingredients].filter(Boolean).join('. '));
                  (parsed?.warnings || []).forEach((w) => parts.push(t('scanner.' + w) || w));
                  if (aiAnalysis?.summary) parts.push(aiAnalysis.summary);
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
          {active === 'report' && (parsed || aiAnalysis) && <ReportResult parsed={parsed} t={t} ai={aiAnalysis} />}
          {active === 'other' && (parsed || text || aiAnalysis) && <OtherResult parsed={parsed} t={t} ai={aiAnalysis} />}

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
