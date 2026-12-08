import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Download, FileHeart, History, Save } from 'lucide-react';
import { Alert, BackButton, SectionHeading, Spinner } from '../components/UI';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { useAssistant } from '../hooks/useAssistant';
import { getSector } from '../data/sectors';
import { buildDietPlan, buildDoctorGuidance, buildUnderstanding, formatDate } from '../utils/helpers';
import { downloadReportPdf } from '../services/pdfService';

const prefLabels = {
  fruits: { en: 'Fruits', te: 'పండ్లు', kn: 'ಹಣ್ಣುಗಳು', hi: 'फल', ta: 'பழங்கள்', ur: 'پھل', ml: 'പഴങ്ങൾ' },
  vegetables: { en: 'Vegetables', te: 'కూరగాయలు', kn: 'ತರಕಾರಿಗಳು', hi: 'सब्ज़ियाँ', ta: 'காய்கறிகள்', ur: 'سبزیاں', ml: 'പച്ചക്കറികൾ' },
  leafy: { en: 'Leafy vegetables', te: 'ఆకు కూరలు', kn: 'ಸೊಪ್ಪುಗಳು', hi: 'हरी पत्तेदार सब्ज़ियाँ', ta: 'இலைக்கீரைகள்', ur: 'ہری پتوں والی سبزیاں', ml: 'ഇലക്കറികൾ' },
  juices: { en: 'Fresh juices', te: 'తాజా రసాలు', kn: 'ತಾಜಾ ರಸಗಳು', hi: 'ताज़ा जूस', ta: 'புதிய பழச்சாறுகள்', ur: 'تازہ جوس', ml: 'പുതിയ ജ്യൂസുകൾ' },
  nuts: { en: 'Nuts and seeds', te: 'గింజలు మరియు విత్తనాలు', kn: 'ಬೀಜಗಳು ಮತ್ತು ಕಾಯಿಗಳು', hi: 'मेवे और बीज', ta: 'கொட்டைகள் மற்றும் விதைகள்', ur: 'مغز اور بیج', ml: 'പരിപ്പുകളും വിത്തുകളും' },
  protein: { en: 'Protein-rich foods', te: 'ప్రోటీన్ అధిక ఆహారం', kn: 'ಪ್ರೋಟೀನ್ ಸಮೃದ್ಧ ಆಹಾರ', hi: 'प्रोटीन युक्त भोजन', ta: 'புரதம் நிறைந்த உணவுகள்', ur: 'پروٹین سے بھرپور غذا', ml: 'പ്രോട്ടീൻ സമൃദ്ധമായ ഭക്ഷണം' },
  dairy: { en: 'Milk and dairy', te: 'పాలు మరియు పాల ఉత్పత్తులు', kn: 'ಹಾಲು ಮತ್ತು ಡೈರಿ', hi: 'दूध और डेयरी', ta: 'பால் மற்றும் பால் பொருட்கள்', ur: 'دودھ اور ڈیری', ml: 'പാലും പാലുൽപ്പന്നങ്ങളും' },
  pulses: { en: 'Pulses and grains', te: 'పప్పులు మరియు ధాన్యాలు', kn: 'ದಾಳಗಳು ಮತ್ತು ಧಾನ್ಯಗಳು', hi: 'दालें और अनाज', ta: 'பருப்பு மற்றும் தானியங்கள்', ur: 'دالیں اور اناج', ml: 'പയറുകളും ധാന്യങ്ങളും' },
  balanced: { en: 'Balanced meals', te: 'సమతుల్య భోజనం', kn: 'ಸಮತೋಲಿತ ಊಟ', hi: 'संतुलित भोजन', ta: 'சமச்சீர் உணவு', ur: 'متوازن غذا', ml: 'സമതുലിത ഭക്ഷണം' },
};

function langKey(language) {
  return ['en','te','kn','hi','ta','ur','ml'].includes(language) ? language : 'en';
}

export default function ReportPage() {
  const { t, language } = useTranslation();
  const { profile, draft, saveAssessment, busy, notify } = useApp();
  const navigate = useNavigate();
  const assistant = useAssistant();
  const reportRef = useRef(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const onSaveRef = useRef(null);
  const onPdfRef = useRef(null);
  const sector = getSector(draft.sectorId);

  useEffect(() => {
    if (!assistant?.enabled) return undefined;
    return assistant.registerHandler('/report', {
      suppressAutoExplain: false,
      onUserText: async (text, intent) => {
        const n = String(text || '').toLowerCase();
        if (/(download|pdf|डाउनलोड|ಡೌನ್.?ಲೋಡ್|డౌన్.?లోడ్|பதிவிறக்க|ഡൗൺലോഡ്|ڈاؤن لوڈ)/.test(n)) {
          assistant.say(t('report.downloadPdf'));
          await onPdfRef.current?.();
          return true;
        }
        if (/(save|सहेज|सेव|ಉಳಿಸ|సేవ్|சேமி|സേവ്|محفوظ)/.test(n)) {
          assistant.say(t('report.saveReport'));
          await onSaveRef.current?.();
          return true;
        }
        if (intent?.type === 'repeat') { assistant.say([t('assistant.explainReport'), t('assistant.howReport')].join(' ')); return true; }
        return false;
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant?.enabled, assistant?.registerHandler, t]);

  if (!sector) return <Navigate to="/sectors" replace />;

  const id = sector.id;
  const understanding = buildUnderstanding(t, id);
  const diet = buildDietPlan(t, id);
  const doctor = buildDoctorGuidance(t, id);
  const answers = draft.answers || {};
  const lk = langKey(language);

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
  onSaveRef.current = onSave;
  onPdfRef.current = onPdf;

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
