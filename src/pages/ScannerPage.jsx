import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, FileText, ScanLine, ShieldAlert, Trash2, UploadCloud, X } from 'lucide-react';
import SmartImage from '../components/SmartImage';
import { Alert, EmptyState, ProgressBar, SectionHeading, Spinner } from '../components/UI';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { IMAGES } from '../data/images';
import { SCANNER_TYPES } from '../data/sectors';
import { extractTextFromFile, parseFoodText, parsePrescriptionText, parseReportText } from '../services/ocrService';
import { deleteScanFile, formatBytes, revokeScanPreview, uploadScanFile } from '../services/storageService';
import { deleteUpload, saveUpload } from '../services/dataService';
import { formatDate } from '../utils/helpers';
import { useAssistant } from '../hooks/useAssistant';

const DEMO_TEXT = {
  food: 'ORGANIC OATS\nIngredients: rolled oats, almonds, flax seeds\nNutrition per 100g: Energy 380 kcal, Protein 13g, Carbohydrate 67g, Sugar 1g, Fat 7g, Fibre 10g, Sodium 5mg',
  prescription: 'Dr. A. Sharma\nTab. Ferrous Ascorbate 100mg - once daily after food for 30 days\nCap. Vitamin D3 60,000 IU - once weekly\nReview after 4 weeks.',
  report: 'Hemoglobin 10.8 g/dL (12-15)\nFerritin 12 ng/mL (20-200)\nVitamin B12 320 pg/mL (200-900)\nFasting Glucose 92 mg/dL (70-100)',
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

function FoodResult({ result, t }) {
  const rows = [
    [t('scanner.calories'), result?.nutrition?.calories],
    [t('scanner.protein'), result?.nutrition?.protein],
    [t('scanner.carbs'), result?.nutrition?.carbs],
    [t('scanner.sugar'), result?.nutrition?.sugar],
    [t('scanner.fat'), result?.nutrition?.fat],
    [t('scanner.fibre'), result?.nutrition?.fibre],
    [t('scanner.sodium'), result?.nutrition?.sodium],
  ].filter(([, value]) => value);
  return (
    <div className="space-y-4">
      {result?.name && <p className="text-sm"><span className="font-bold">{t('scanner.productName')}:</span> {result.name}</p>}
      {result?.ingredients && <p className="text-sm leading-relaxed"><span className="font-bold">{t('scanner.ingredients')}:</span> {result.ingredients}</p>}
      {rows.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between rounded-xl bg-brand-50 px-3 py-2 text-sm">
              <span className="font-semibold text-slate-600">{label}</span>
              <span className="font-bold text-ink-900">{value}</span>
            </div>
          ))}
        </div>
      )}
      <Alert type="info">{t('scanner.simpleExplanation')}: {rows.length ? t('scanner.reviewNote') : t('scanner.notFound')}</Alert>
    </div>
  );
}

export default function ScannerPage() {
  const { t, language } = useTranslation();
  const { user, uploads, refreshHistory, notify } = useApp();
  const assistant = useAssistant();
  const [active, setActive] = useState('food');
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [progress, setProgress] = useState(0);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState(null);
  const [showText, setShowText] = useState(false);
  const [barcode, setBarcode] = useState('');
  const fileRef = useRef(null);

  // Release object URLs when a new file is chosen, the scan is cleared, or the page unmounts.
  useEffect(() => () => {
    if (previewUrl.startsWith('blob:')) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const info = useMemo(() => ({
    food: { title: t('scanner.foodTitle'), text: t('scanner.foodText'), image: IMAGES.packet },
    prescription: { title: t('scanner.prescriptionTitle'), text: t('scanner.prescriptionText'), image: IMAGES.medicine },
    xray: { title: t('scanner.xrayTitle'), text: t('scanner.xrayText'), image: IMAGES.xray },
    report: { title: t('scanner.reportTitle'), text: t('scanner.reportText'), image: IMAGES.lab },
  }), [t]);

  function resetScan(nextType = active) {
    setActive(nextType);
    setFile(null);
    setPreviewUrl('');
    setProgress(0);
    setOcrProgress(0);
    setText('');
    setParsed(null);
    setShowText(false);
    setBarcode('');
    if (fileRef.current) fileRef.current.value = '';
  }

  function onFileChange(event) {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (selected.size > 10 * 1024 * 1024) {
      notify(t('scanner.tooLarge'), 'error');
      return;
    }
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(selected.type)) {
      notify(t('scanner.wrongType'), 'error');
      return;
    }
    setFile(selected);
    setText('');
    setParsed(null);
    setPreviewUrl(selected.type.startsWith('image/') ? URL.createObjectURL(selected) : '');
  }

  function parseForType(type, value) {
    if (type === 'food') return parseFoodText(value);
    if (type === 'prescription') return parsePrescriptionText(value);
    if (type === 'report') return parseReportText(value);
    return null;
  }

  async function scan() {
    if (!file) return notify(t('validation.fileRequired'), 'error');
    setBusy(true);
    setOcrProgress(0);
    try {
      let extracted = '';
      try {
        extracted = await extractTextFromFile(file, setOcrProgress);
      } catch (error) {
        console.warn('[NUTRICARE] OCR unavailable', error);
        notify(t('scanner.ocrFailed'), 'error');
      }
      setText(extracted);
      setParsed(parseForType(active, extracted));
    } finally {
      setBusy(false);
    }
  }

  function loadDemo() {
    const sample = DEMO_TEXT[active] || '';
    setText(sample);
    setParsed(parseForType(active, sample));
    notify(t('scanner.demoSampleLoaded'));
  }

  async function save() {
    if (!file) return notify(t('validation.fileRequired'), 'error');
    setBusy(true);
    setProgress(0);
    try {
      const storage = await uploadScanFile(user, file, active, setProgress);
      await saveUpload(user, {
        ...storage,
        type: active,
        extractedText: text,
        parsed: parsed || null,
        barcode: barcode || null,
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
      if (codes[0]?.rawValue) {
        setBarcode(codes[0].rawValue);
        notify(`${t('scanner.barcodeResult')}: ${codes[0].rawValue}`);
      } else {
        notify(t('scanner.barcodeNotFound'), 'error');
      }
    } catch (error) {
      notify(t('scanner.barcodeNotFound'), 'error');
    }
  }

  const activeInfo = info[active];

  return (
    <div className="space-y-8">
      <SectionHeading title={t('scanner.title')} subtitle={t('scanner.subtitle')} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {SCANNER_TYPES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => resetScan(item.id)}
            className={`card card-hover overflow-hidden text-start ${active === item.id ? 'ring-4 ring-brand-200 border-brand-400' : ''}`}
          >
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

            {ocrProgress > 0 && ocrProgress < 100 && <ProgressBar value={ocrProgress} label={t('scanner.scanning')} />}
            {progress > 0 && progress < 100 && <ProgressBar value={progress} label={t('scanner.uploadProgress')} />}

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={scan} disabled={busy || !file || active === 'xray'} className="btn-primary"><ScanLine size={16} /> {t('scanner.scanButton')}</button>
              <button type="button" onClick={save} disabled={busy || !file} className="btn-secondary"><UploadCloud size={16} /> {t('scanner.save')}</button>
              <button type="button" onClick={loadDemo} className="btn-secondary">{t('scanner.ocrDemoButton')}</button>
              <button type="button" onClick={() => resetScan(active)} className="btn-ghost text-slate-600"><X size={16} /> {t('scanner.clear')}</button>
            </div>

            {active === 'xray' && <Alert type="warning"><strong>{t('scanner.radiologistNote')}</strong><p className="mt-1">{t('scanner.xrayDisclaimer')}</p></Alert>}
            {active === 'prescription' && <Alert type="danger">{t('scanner.medicalDisclaimer')}</Alert>}
            {active === 'report' && <Alert type="warning">{t('scanner.reviewNote')}</Alert>}
            <Alert type="info" className="text-xs">{t('scanner.privacyNote')}</Alert>
          </div>
        </CardShell>

        <CardShell title={t('scanner.extractedTitle')} subtitle={t('scanner.reviewNote')}>
          {busy && <Spinner label={t('scanner.scanning')} />}
          {!busy && !text && !parsed && active !== 'xray' && <p className="text-sm text-slate-500">{t('scanner.notFound')}</p>}

          {active === 'food' && parsed && <FoodResult result={parsed} t={t} />}

          {active === 'prescription' && parsed && (
            <div className="space-y-4 text-sm">
              {parsed.medicines?.length > 0 && <div><p className="font-bold mb-1">{t('scanner.medicines')}</p><ul className="list-disc ps-5 space-y-1">{parsed.medicines.map((item, i) => <li key={i}>{item}</li>)}</ul></div>}
              {parsed.dosage?.length > 0 && <div><p className="font-bold mb-1">{t('scanner.dosage')}</p><ul className="list-disc ps-5 space-y-1">{parsed.dosage.map((item, i) => <li key={i}>{item}</li>)}</ul></div>}
              {parsed.instructions?.length > 0 && <div><p className="font-bold mb-1">{t('scanner.instructions')}</p><ul className="list-disc ps-5 space-y-1">{parsed.instructions.map((item, i) => <li key={i}>{item}</li>)}</ul></div>}
              <Alert type="danger">{t('scanner.medicalDisclaimer')}</Alert>
            </div>
          )}

          {active === 'report' && Array.isArray(parsed) && (
            <div className="overflow-x-auto">
              {parsed.length === 0 ? <p className="text-sm text-slate-500">{t('scanner.notFound')}</p> : (
                <table className="w-full min-w-[32rem] whitespace-nowrap text-sm">
                  <thead><tr className="border-b border-brand-100 text-start text-xs uppercase tracking-wide text-slate-500"><th className="py-2 pe-2">{t('scanner.test')}</th><th className="py-2 pe-2">{t('scanner.result')}</th><th className="py-2 pe-2">{t('scanner.unit')}</th><th className="py-2">{t('scanner.reference')}</th></tr></thead>
                  <tbody>{parsed.map((row, i) => <tr key={i} className="border-b border-slate-100"><td className="py-2 pe-2 font-semibold">{row.test}</td><td className="py-2 pe-2">{row.result}</td><td className="py-2 pe-2">{row.unit || '—'}</td><td className="py-2 text-slate-500">{row.reference || '—'}</td></tr>)}</tbody>
                </table>
              )}
            </div>
          )}

          {active === 'xray' && (
            <Alert type="warning">
              <p className="font-bold">{t('scanner.radiologistNote')}</p>
              <p className="mt-1">{t('scanner.xrayDisclaimer')}</p>
            </Alert>
          )}

          {text && (
            <div className="mt-4">
              <button type="button" onClick={() => setShowText((v) => !v)} className="text-sm font-bold text-brand-700 hover:underline">
                {showText ? t('scanner.hideText') : t('scanner.showText')}
              </button>
              {showText && <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap rounded-2xl bg-slate-50 p-4 text-xs text-slate-700">{text}</pre>}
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
                    <p className="text-xs font-bold uppercase tracking-wide text-brand-600">{t(`scanner.${item.type}Title`)}</p>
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
