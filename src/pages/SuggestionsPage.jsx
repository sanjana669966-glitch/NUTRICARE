import { Navigate, useNavigate } from 'react-router-dom';
import { Apple, CalendarClock, CheckCircle2, Info, Leaf, Moon, Sun, Sunset } from 'lucide-react';
import SmartImage from '../components/SmartImage';
import { Alert, BackButton, NextButton, SectionHeading } from '../components/UI';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { FOOD_PREFERENCE_KEYS, getSector } from '../data/sectors';
import { IMAGES } from '../data/images';
import { buildDietPlan, buildUnderstanding, splitItems } from '../utils/helpers';

const ICONS = { Apple, Leaf, CupSoda: Sun, Nut: Leaf, Egg: Apple, Milk: Sun, Wheat: Leaf, UtensilsCrossed: CalendarClock, Carrot: Leaf };

function PrefIcon({ name }) {
  const Icon = ICONS[name] || Leaf;
  return <Icon size={16} aria-hidden="true" />;
}

export default function SuggestionsPage() {
  const { t } = useTranslation();
  const { profile, draft, updateDraft } = useApp();
  const navigate = useNavigate();
  const sector = getSector(draft.sectorId);

  if (!sector) return <Navigate to="/sectors" replace />;

  const id = sector.id;
  const understanding = buildUnderstanding(t, id);
  const diet = buildDietPlan(t, id);
  const prefs = draft.foodPreferences || [];

  function togglePref(key) {
    const next = prefs.includes(key) ? prefs.filter((item) => item !== key) : [...prefs, key];
    updateDraft({ foodPreferences: next });
  }

  const mealBlocks = [
    { key: 'morning', icon: Sun, title: t('suggestions.morning'), items: diet.morning, color: 'bg-amber-50 text-amber-700' },
    { key: 'lunch', icon: CalendarClock, title: t('suggestions.lunch'), items: diet.lunch, color: 'bg-emerald-50 text-emerald-700' },
    { key: 'evening', icon: Sunset, title: t('suggestions.evening'), items: diet.evening, color: 'bg-orange-50 text-orange-700' },
    { key: 'night', icon: Moon, title: t('suggestions.night'), items: diet.night, color: 'bg-indigo-50 text-indigo-700' },
  ];

  return (
    <div className="space-y-8">
      <SectionHeading kicker={t(`sector.${id}.title`)} title={t('suggestions.title')} subtitle={t('suggestions.subtitle')} />
      <Alert type="warning">{t('suggestions.disclaimer')}</Alert>

      <section className="card p-5 sm:p-7">
        <h2 className="text-xl font-extrabold text-ink-900">{t('suggestions.understandingTitle')}</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {[
            [t('suggestions.meaningLabel'), understanding.meaning],
            [t('suggestions.symptomsLabel'), understanding.symptoms],
            [t('suggestions.importanceLabel'), understanding.effects],
            [t('suggestions.risksLabel'), understanding.risks],
            [t('suggestions.consultLabel'), understanding.consult],
          ].map(([label, value]) => (
            <article key={label} className="rounded-2xl bg-brand-50/50 p-4">
              <p className="text-xs font-extrabold uppercase tracking-wide text-brand-700">{label}</p>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{value}</p>
            </article>
          ))}
        </div>
        <div className="mt-4 rounded-2xl border border-brand-100 bg-white p-4 text-sm text-slate-700">
          <p className="font-bold text-ink-900">{t('suggestions.ageWeightNote')}</p>
          <p className="mt-1 break-words">{profile?.fullName} · {profile?.age} · {profile?.weight} kg. {t('suggestions.sampleNote')}</p>
        </div>
      </section>

      <section className="card p-5 sm:p-7">
        <h2 className="text-xl font-extrabold text-ink-900">{t('suggestions.preferenceTitle')}</h2>
        <p className="mt-1 text-sm text-slate-600">{t('suggestions.preferenceSubtitle')}</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FOOD_PREFERENCE_KEYS.map((item) => {
            const active = prefs.includes(item.key);
            const label = t(`home.feature3Title`) ? t(`suggestions.preferenceTitle`) : item.key;
            // Map preference keys to translation labels in a stable way.
            const labels = {
              fruits: t('scanner.nutrition') ? null : null,
            };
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
            const display = (prefLabels[item.key] && prefLabels[item.key][t('meta.languageName') === 'తెలుగు' ? 'te' : t('meta.languageName') === 'ಕನ್ನಡ' ? 'kn' : t('meta.languageName') === 'हिन्दी' ? 'hi' : t('meta.languageName') === 'اردو' ? 'ur' : 'en']) || item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => togglePref(item.key)}
                className={`flex min-h-11 items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-sm font-bold transition ${active ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-slate-200 text-slate-700 hover:bg-brand-50/40'}`}
                aria-pressed={active}
              >
                <span className="flex min-w-0 items-center gap-2 break-words"><PrefIcon name={item.icon} /> {display}</span>
                {active && <CheckCircle2 size={16} className="text-brand-600" />}
              </button>
            );
          })}
        </div>
        <p className="mt-4 text-xs text-slate-500">{t('suggestions.selectedLabel')}: {prefs.length ? prefs.length : t('suggestions.noPrefs')}</p>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionHeading title={t('suggestions.dietTitle')} subtitle={t('suggestions.dietSubtitle')} />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {mealBlocks.map((block) => (
            <article key={block.key} className="card p-5">
              <div className="mb-3 flex items-center gap-3">
                <span className={`grid h-11 w-11 place-items-center rounded-2xl ${block.color}`}><block.icon size={20} aria-hidden="true" /></span>
                <h3 className="text-lg font-extrabold text-ink-900">{block.title}</h3>
              </div>
              <ul className="space-y-2 text-sm text-slate-700">
                {(block.items || []).map((item, index) => (
                  <li key={index} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" /> <span>{item}</span></li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <div className="card overflow-hidden">
          <div className="grid md:grid-cols-[220px_1fr]">
            <SmartImage src={IMAGES.nutrition} fallback={IMAGES.heroFallback} alt={t('suggestions.dietTitle')} className="h-44 md:h-full" />
            <div className="space-y-3 p-5 text-sm text-slate-700">
              <Alert type="info"><Info size={16} className="inline me-1" /> {t('suggestions.noteWholeFruits')}</Alert>
              <Alert type="warning">{t('suggestions.noteIndividual')}</Alert>
              <Alert type="warning">{t('suggestions.noteNoSupplements')}</Alert>
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap justify-between gap-3">
        <BackButton onClick={() => navigate('/assessment')} label={t('suggestions.backAssessment')} />
        <NextButton onClick={() => navigate('/doctor')} label={t('suggestions.nextDoctor')} />
      </div>
    </div>
  );
}
