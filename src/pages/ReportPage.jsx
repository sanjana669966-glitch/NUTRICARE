import { useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Download, FileHeart, History, Save } from 'lucide-react';
import { Alert, BackButton, SectionHeading, Spinner } from '../components/UI';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { getSector } from '../data/sectors';
import { buildDietPlan, buildDoctorGuidance, buildUnderstanding, formatDate } from '../utils/helpers';
import { downloadReportPdf } from '../services/pdfService';

const prefLabels = {
  fruits: { en: 'Fruits', te: 'పండ్లు', kn: 'ಹಣ್ಣುಗಳು', hi: 'फल', ur: 'پھل' },
  vegetables: { en: 'Vegetables', te: 'కూరగాయలు', kn: 'ತರಕಾರಿಗಳು', hi: 'सब्ज़ियाँ', ur: 'سبزیاں' },
  leafy: { en: 'Leafy vegetables', te: 'ఆకుకూరలు', kn: 'ಸೊಪ್ಪುಗಳು', hi: 'हरी पत्तेदार सब्ज़ियाँ', ur: 'پتوں والی سبزیاں' },
  juices: { en: 'Fresh juices', te: 'తాజా రసాలు', kn: 'ತಾಜಾ ರಸಗಳು', hi: 'ताज़ा रस', ur: 'تازہ جوس' },
  nuts: { en: 'Nuts and seeds', te: 'గింజలు మరియు విత్తనాలు', kn: 'ಬೀಜಗಳು ಮತ್ತು ಕಾಳುಗಳು', hi: 'मेवे और बीज', ur: 'گری دار میوے اور بیج' },
  protein: { en: 'Protein-rich foods', te: 'ప్రోటీన్ అధిక ఆహారం', kn: 'ಪ್ರೋಟೀನ್ ಸಮೃದ್ಧ ಆಹಾರ', hi: 'प्रोटीन युक्त भोजन', ur: 'پروٹین سے بھرپور خوراک' },
  dairy: { en: 'Milk and dairy', te: 'పాలు మరియు పాల ఉత్పత్తులు', kn: 'ಹಾಲು ಮತ್ತು ಡೈರಿ', hi: 'दूध और डेयरी', ur: 'دودھ اور ڈیری' },
  pulses: { en: 'Pulses and grains', te: 'పప్పులు మరియు ధాన్యాలు', kn: 'ದ್ವಿದಳ ಧಾನ್ಯಗಳು ಮತ್ತು ಧಾನ್ಯಗಳು', hi: 'दालें और अनाज', ur: 'دالیں اور اناج' },
  balanced: { en: 'Balanced meals', te: 'సమతుల్య భోజనం', kn: 'ಸಮತೋಲಿತ ಊಟ', hi: 'संतुलित भोजन', ur: 'متوازن کھانا' },
};

function langKey(t) {
  const name = t('meta.languageName');
  if (name === 'తెలుగు') return 'te';
  if (name === 'ಕನ್ನಡ') return 'kn';
  if (name === 'हिन्दी') return 'hi';
  if (name === 'اردو') return 'ur';
  return 'en';
}

export default function ReportPage() {
  const { t, language } = useTranslation();
  const { profile, draft, saveAssessment, busy, notify } = useApp();
  const navigate = useNavigate();
  const reportRef = useRef(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const sector = getSector(draft.sectorId);
  if (!sector) return <Navigate to="/sectors" replace />;

  const id = sector.id;
  const understanding = buildUnderstanding(t, id);
  const diet = buildDietPlan(t, id);
  const doctor = buildDoctorGuidance(t, id);
  const answers = draft.answers || {};
  const lk = langKey(t);

  async function onPdf() {
    if (!reportRef.current) return;
    setPdfBusy(true);
    try {
      await downloadReportPdf(reportRef.current, `nutricare-${id}-report.pdf`);
    } catch (error) {
      console.error('[NUTRICARE] PDF export failed.', error);
      notify(t('common.error'), 'error');
    } finally {
      setPdfBusy(false);
    }
  }

  async function onSave() {
    const record = await saveAssessment();
    if (record) navigate('/history');
  }

  return (
    <div className="space-y-6">
      <SectionHeading title={t('report.title')} subtitle={t('report.subtitle')} />

      <div ref={reportRef} className="card space-y-6 p-5 sm:p-8 bg-white">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-brand-100 pb-5">
          <div>
            <p className="section-kicker">NUTRICARE</p>
            <h1 className="mt-1 text-2xl font-extrabold text-ink-900">{t('report.title')}</h1>
            <p className="mt-1 text-sm text-slate-500">{t('report.generatedOn')}: {formatDate(new Date().toISOString(), language)}</p>
          </div>
          <div className="min-w-0 max-w-full break-words rounded-2xl bg-brand-50 px-4 py-3 text-sm">
            <p className="font-bold text-brand-800">{t(`sector.${id}.title`)}</p>
            <p className="text-slate-600">{profile?.fullName}</p>
          </div>
        </div>

        <section>
          <h2 className="text-lg font-extrabold text-ink-900">{t('report.personalDetails')}</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            {[ [t('home.fullName'), profile?.fullName], [t('home.age'), profile?.age], [t('home.gender'), profile?.gender ? t(`home.${profile.gender === 'prefer-not' ? 'preferNot' : profile.gender}`) : '—'], [t('home.weight'), profile?.weight ? `${profile.weight} kg` : '—'] ].map(([k,v]) => (
              <div key={k} className="min-w-0 rounded-xl bg-slate-50 p-3"><p className="break-words text-xs font-semibold text-slate-500">{k}</p><p className="break-words font-bold text-ink-900">{v || '—'}</p></div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-extrabold text-ink-900">{t('report.answersSection')}</h2>
          <div className="mt-3 grid gap-2">
            {Object.entries(answers).map(([key, value]) => (
              <div key={key} className="flex flex-col gap-1 rounded-xl bg-slate-50 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span className="text-slate-700">{t(`sector.${id}.questions.${key}`)}</span>
                <span className="font-bold text-brand-700">{t(`assessment.${value}`)}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-xl bg-amber-50 p-3 text-sm">
            <p className="font-bold text-amber-900">{t('report.additionalSection')}</p>
            <p className="mt-1 break-words text-amber-900">{draft.additionalSymptoms || t('report.noAdditional')}</p>
          </div>
        </section>

        <section>
          <h2 className="text-lg font-extrabold text-ink-900">{t('report.infoSection')}</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2 text-sm">
            {[[t('suggestions.meaningLabel'), understanding.meaning], [t('suggestions.symptomsLabel'), understanding.symptoms], [t('suggestions.risksLabel'), understanding.risks], [t('suggestions.consultLabel'), understanding.consult]].map(([k,v]) => (
              <div key={k} className="rounded-xl border border-brand-100 p-3"><p className="font-bold text-brand-800">{k}</p><p className="mt-1 text-slate-700">{v}</p></div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-extrabold text-ink-900">{t('report.foodSection')}</h2>
          <p className="mt-2 break-words text-sm text-slate-700"><span className="font-bold">{t('report.preferencesLabel')}:</span> {(draft.foodPreferences || []).map((k) => prefLabels[k]?.[lk] || k).join(', ') || t('suggestions.noPrefs')}</p>
          <div className="mt-3 grid gap-3 md:grid-cols-2 text-sm">
            {[['morning', t('suggestions.morning')], ['lunch', t('suggestions.lunch')], ['evening', t('suggestions.evening')], ['night', t('suggestions.night')]].map(([k, label]) => (
              <div key={k} className="rounded-xl bg-brand-50/50 p-3">
                <p className="font-bold text-brand-800">{label}</p>
                <ul className="mt-1 list-disc ps-5 text-slate-700">{(diet[k] || []).map((item, i) => <li key={i}>{item}</li>)}</ul>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-extrabold text-ink-900">{t('report.doctorSection')}</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2 text-sm">
            <div className="rounded-xl border border-brand-100 p-3"><p className="font-bold text-brand-800">{t('doctor.specialistTitle')}</p><p className="mt-1">{doctor.specialists}</p></div>
            <div className="rounded-xl border border-brand-100 p-3"><p className="font-bold text-brand-800">{t('doctor.testsTitle')}</p><p className="mt-1">{doctor.tests}</p></div>
          </div>
        </section>

        <Alert type="warning">{t('report.disclaimer')}</Alert>
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={onSave} disabled={busy} className="btn-primary"><Save size={16} /> {busy ? t('common.loading') : t('report.saveButton')}</button>
        <button type="button" onClick={onPdf} disabled={pdfBusy} className="btn-secondary"><Download size={16} /> {pdfBusy ? t('common.loading') : t('report.pdfButton')}</button>
        <button type="button" onClick={() => navigate('/history')} className="btn-secondary"><History size={16} /> {t('report.historyButton')}</button>
        <BackButton onClick={() => navigate('/doctor')} />
      </div>
    </div>
  );
}
