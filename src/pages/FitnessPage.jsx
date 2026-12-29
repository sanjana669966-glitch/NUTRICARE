import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Calculator, Dumbbell, Droplets, Flame, HeartPulse, PersonStanding, Timer, Utensils } from 'lucide-react';
import SmartImage from '../components/SmartImage';
import { Alert, BackButton, NextButton, SectionHeading } from '../components/UI';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { useAssistant } from '../hooks/useAssistant';
import { IMAGES } from '../data/images';
import { getSector } from '../data/sectors';
import {
  ACTIVITY_LEVELS, DURATIONS, FOOD_PREFERENCE_OPTIONS, GOALS, MUSCLE_GROUPS,
  YOGA, EXERCISES, OTHER_ACTIVITIES, calcBMR, calcTDEE, calcTargetCalories,
  calcCaloriesBurned, macroTargets, hydrationLiters, getPostWorkoutFoods,
  inferDietPreference, suggestDailyPlan, calcBMI, bmiCategory,
} from '../data/fitness';

const TABS = [
  { id: 'yoga', icon: PersonStanding },
  { id: 'exercise', icon: Dumbbell },
  { id: 'other', icon: Activity },
];

function num(v) { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; }

export default function FitnessPage() {
  const { t } = useTranslation();
  const { profile, draft, updateDraft } = useApp();
  const assistant = useAssistant();
  const navigate = useNavigate();

  // Optional inputs and selections are kept in the existing draft so a page
  // refresh restores the exact state of Step 6. Registered details are read-only
  // (weight may be adjusted if it changed since registration).
  const [tab, setTab] = useState(draft.fitnessTab || 'yoga');
  const [yogaLevel, setYogaLevel] = useState(draft.fitnessYogaLevel || 'basic');
  const [exerciseGroup, setExerciseGroup] = useState(draft.fitnessExerciseGroup || 'beginner');
  const [exerciseLevel, setExerciseLevel] = useState(draft.fitnessExerciseLevel || 'basic');
  const [goal, setGoal] = useState(draft.fitnessGoal || 'maintain');
  const [activityLevel, setActivityLevel] = useState(draft.fitnessActivity || 'light');
  const [dietPref, setDietPref] = useState(draft.fitnessDietPref || inferDietPreference(draft));
  const [heightCm, setHeightCm] = useState(draft.fitnessHeight || '');
  const [weightEdit, setWeightEdit] = useState(draft.fitnessWeight || '');
  const [duration, setDuration] = useState(DURATIONS.includes(Number(draft.fitnessDuration)) ? Number(draft.fitnessDuration) : 20);
  const [selectedId, setSelectedId] = useState(draft.fitnessSelected || 'easy_pose');

  useEffect(() => {
    updateDraft({
      fitnessTab: tab,
      fitnessYogaLevel: yogaLevel,
      fitnessExerciseGroup: exerciseGroup,
      fitnessExerciseLevel: exerciseLevel,
      fitnessGoal: goal,
      fitnessActivity: activityLevel,
      fitnessDietPref: dietPref,
      fitnessHeight: heightCm,
      fitnessWeight: weightEdit,
      fitnessDuration: duration,
      fitnessSelected: selectedId,
    });
  }, [updateDraft, tab, yogaLevel, exerciseGroup, exerciseLevel, goal, activityLevel, dietPref, heightCm, weightEdit, duration, selectedId]);

  const profileWeight = num(profile?.weight);
  const age = num(profile?.age);
  const gender = profile?.gender || '';
  const weight = num(weightEdit) || profileWeight;
  const height = num(heightCm);
  const sector = getSector(draft.sectorId);
  const healthNoteKey = sector ? `fitness.healthNotes.${sector.id}` : '';

  const items = useMemo(() => {
    if (tab === 'yoga') return YOGA.filter((i) => i.level === yogaLevel);
    if (tab === 'exercise') return EXERCISES.filter((i) => i.group === exerciseGroup && i.level === exerciseLevel);
    return OTHER_ACTIVITIES;
  }, [tab, yogaLevel, exerciseGroup, exerciseLevel]);

  useEffect(() => {
    if (!items.find((i) => i.id === selectedId)) setSelectedId(items[0]?.id || '');
  }, [items, selectedId]);

  const selected = items.find((i) => i.id === selectedId) || items[0] || null;
  const burned = selected ? calcCaloriesBurned(selected.met, weight, duration) : null;
  const bmr = calcBMR({ gender, weightKg: weight, heightCm: height, age });
  const tdee = calcTDEE(bmr, activityLevel);
  const targetCalories = calcTargetCalories(tdee, goal);
  const macros = macroTargets(targetCalories, goal);
  const water = hydrationLiters(weight, duration);
  const bmi = calcBMI(weight, height);
  const bmiKey = bmiCategory(bmi);
  const foods = getPostWorkoutFoods(dietPref);
  const planIds = suggestDailyPlan({ goalId: goal, activityLevelId: activityLevel, age });
  const allActivities = [...YOGA, ...EXERCISES, ...OTHER_ACTIVITIES];
  const planItems = planIds.map((id) => allActivities.find((a) => a.id === id)).filter(Boolean);

  useEffect(() => {
    if (!assistant?.enabled) return undefined;
    return assistant.registerHandler?.('/fitness', {
      suppressAutoExplain: false,
      onUserText: async (textInput) => {
        const n = String(textInput || '').toLowerCase();
        if (/(yoga)/.test(n)) { setTab('yoga'); assistant.say(t('fitness.yogaTitle')); return true; }
        if (/(exercise|gym|workout)/.test(n)) { setTab('exercise'); assistant.say(t('fitness.exerciseTitle')); return true; }
        if (/(walk|jog|run|cycl|skip|dance|stretch|other|activity)/.test(n)) { setTab('other'); assistant.say(t('fitness.otherTitle')); return true; }
        if (/(calorie|calculate)/.test(n)) { assistant.say(t('fitness.calorieExplain')); return true; }
        return false;
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant?.enabled, assistant?.registerHandler, t]);

  const nameFor = (id) => {
    const v = t(`fitness.items.${id}.name`);
    return v === `fitness.items.${id}.name` ? id.replace(/_/g, ' ') : v;
  };
  const textFor = (id, field, fallback = '') => {
    const key = `fitness.items.${id}.${field}`;
    const v = t(key);
    return v === key ? fallback : v;
  };
  const muscleLabel = (key) => {
    const v = t(`fitness.muscleGroups.${key}`);
    return v === `fitness.muscleGroups.${key}` ? key.replace(/([A-Z])/g, ' $1').toLowerCase() : v;
  };
  const genderLabel = gender === 'male'
    ? t('home.male')
    : gender === 'female'
      ? t('home.female')
      : gender === 'prefer-not'
        ? t('home.preferNot')
        : t('fitness.genderNotSpecified');
  const dietLabel = t(FOOD_PREFERENCE_OPTIONS.find((o) => o.id === dietPref)?.labelKey || 'fitness.veg');
  const patternLabel = draft.dietPattern ? t(`suggestions.enhanced.styles.${draft.dietPattern}`) : '';

  return (
    <div className="space-y-8">
      <SectionHeading title={t('fitness.title')} subtitle={t('fitness.subtitle')} />

      <Alert type="warning">
        <p className="font-bold">{t('fitness.safetyTitle')}</p>
        <p className="mt-1 text-sm">{t('fitness.safetyText')}</p>
      </Alert>

      {/* Personalised from registration and earlier steps — no re-asking. */}
      <section className="card p-5 sm:p-6" aria-labelledby="fitness-personal-title">
        <h3 id="fitness-personal-title" className="text-lg font-extrabold text-ink-900 flex items-center gap-2">
          <HeartPulse size={18} className="text-brand-600" /> {t('fitness.personalTitle')}
        </h3>
        <p className="mt-1 text-sm text-slate-600">{t('fitness.personalText')}</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-brand-50/70 p-3 text-sm"><p className="text-xs font-semibold text-slate-500">{t('fitness.age')}</p><p className="font-extrabold text-ink-900">{age || '—'}</p></div>
          <div className="rounded-xl bg-brand-50/70 p-3 text-sm"><p className="text-xs font-semibold text-slate-500">{t('fitness.weight')}</p><p className="font-extrabold text-ink-900">{weight || '—'}</p></div>
          <div className="rounded-xl bg-brand-50/70 p-3 text-sm"><p className="text-xs font-semibold text-slate-500">{t('home.gender')}</p><p className="font-extrabold text-ink-900">{genderLabel}</p></div>
          <div className="rounded-xl bg-brand-50/70 p-3 text-sm"><p className="text-xs font-semibold text-slate-500">{t('fitness.healthFocus')}</p><p className="font-extrabold text-ink-900">{sector ? t(`sector.${sector.id}.title`) : t('fitness.healthFocusNone')}</p></div>
        </div>
        {healthNoteKey && t(healthNoteKey) !== healthNoteKey && (
          <Alert type="info" className="mt-4">{t(healthNoteKey)}</Alert>
        )}
        {patternLabel && <p className="mt-3 text-xs text-slate-600"><span className="font-bold">{t('fitness.dietFromProfile')}:</span> {patternLabel}</p>}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="card p-5 sm:p-6">
          <h3 className="text-lg font-extrabold text-ink-900 flex items-center gap-2"><Calculator size={18} className="text-brand-600" /> {t('fitness.profileCalcTitle')}</h3>
          <p className="mt-1 text-sm text-slate-600">{t('fitness.profileCalcText')}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm"><span className="label">{t('fitness.age')}</span><input className="input mt-1" value={age || ''} readOnly placeholder={t('fitness.fromProfile')} /></label>
            <label className="text-sm"><span className="label">{t('fitness.weight')}</span><input className="input mt-1" type="number" min="20" max="300" value={weightEdit} onChange={(e) => setWeightEdit(e.target.value)} placeholder={profileWeight || t('fitness.fromProfile')} /></label>
            <label className="text-sm"><span className="label">{t('fitness.height')}</span><input className="input mt-1" type="number" min="80" max="230" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} placeholder={t('fitness.heightPlaceholder')} /></label>
            <label className="text-sm"><span className="label">{t('fitness.goal')}</span>
              <select className="input mt-1" value={goal} onChange={(e) => setGoal(e.target.value)}>
                {GOALS.map((g) => <option key={g.id} value={g.id}>{t(g.labelKey)}</option>)}
              </select>
            </label>
            <label className="text-sm"><span className="label">{t('fitness.activityLevel')}</span>
              <select className="input mt-1" value={activityLevel} onChange={(e) => setActivityLevel(e.target.value)}>
                {ACTIVITY_LEVELS.map((l) => <option key={l.id} value={l.id}>{t(l.labelKey)}</option>)}
              </select>
            </label>
            <label className="text-sm"><span className="label">{t('fitness.dietPreference')}</span>
              <select className="input mt-1" value={dietPref} onChange={(e) => setDietPref(e.target.value)}>
                {FOOD_PREFERENCE_OPTIONS.map((o) => <option key={o.id} value={o.id}>{t(o.labelKey)}</option>)}
              </select>
            </label>
          </div>
          <p className="mt-3 text-xs text-slate-500">{weightEdit && Number(weightEdit) !== profileWeight ? t('fitness.weightEdited') : t('fitness.weightFromProfile')}</p>
          {(!weight || !age) && <Alert type="warning" className="mt-4">{t('fitness.missingProfile')}</Alert>}
        </div>

        <div className="card p-5 sm:p-6">
          <h3 className="text-lg font-extrabold text-ink-900 flex items-center gap-2"><Flame size={18} className="text-brand-600" /> {t('fitness.calorieTitle')}</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-brand-50 p-4"><p className="text-xs font-bold text-slate-500">{t('fitness.bmr')}</p><p className="text-xl font-extrabold text-ink-900">{bmr ? `${Math.round(bmr)} kcal` : '—'}</p></div>
            <div className="rounded-2xl bg-brand-50 p-4"><p className="text-xs font-bold text-slate-500">{t('fitness.tdee')}</p><p className="text-xl font-extrabold text-ink-900">{tdee ? `${Math.round(tdee)} kcal` : '—'}</p></div>
            <div className="rounded-2xl bg-emerald-50 p-4"><p className="text-xs font-bold text-slate-500">{t('fitness.targetCalories')}</p><p className="text-xl font-extrabold text-ink-900">{targetCalories ? `${targetCalories} kcal` : '—'}</p></div>
            <div className="rounded-2xl bg-sky-50 p-4"><p className="text-xs font-bold text-slate-500">{t('fitness.water')}</p><p className="text-xl font-extrabold text-ink-900">{water ? `${water.toFixed(1)} L` : '—'}</p></div>
          </div>
          {bmi && <p className="mt-3 text-sm text-slate-700"><span className="font-semibold">{t('fitness.bmi')}:</span> {bmi.toFixed(1)} ({t(`fitness.bmi_${bmiKey}`)})</p>}
          {macros && <p className="mt-2 text-sm text-slate-700"><span className="font-semibold">{t('fitness.macros')}:</span> {t('fitness.protein')} ~{macros.proteinG} g · {t('fitness.carbs')} ~{macros.carbsG} g · {t('fitness.fat')} ~{macros.fatG} g</p>}
          <p className="mt-3 text-xs text-slate-500">{t('fitness.calorieNote')}</p>
        </div>
      </div>

      <div className="card p-5 sm:p-6">
        <div className="flex flex-wrap gap-2">
          {TABS.map(({ id, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setTab(id)} aria-pressed={tab === id} className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ${tab === id ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
              <Icon size={16} /> {t(`fitness.tab_${id}`)}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-3">
            {tab === 'yoga' && (
              <label className="text-sm"><span className="label">{t('fitness.level')}</span>
                <select className="input mt-1" value={yogaLevel} onChange={(e) => setYogaLevel(e.target.value)}>
                  <option value="basic">{t('fitness.basic')}</option>
                  <option value="intermediate">{t('fitness.intermediate')}</option>
                  <option value="advanced">{t('fitness.advanced')}</option>
                </select>
              </label>
            )}
            {tab === 'exercise' && (
              <>
                <label className="text-sm"><span className="label">{t('fitness.group')}</span>
                  <select className="input mt-1" value={exerciseGroup} onChange={(e) => setExerciseGroup(e.target.value)}>
                    <option value="beginner">{t('fitness.beginner')}</option>
                    <option value="gym">{t('fitness.gym')}</option>
                  </select>
                </label>
                <label className="text-sm"><span className="label">{t('fitness.level')}</span>
                  <select className="input mt-1" value={exerciseLevel} onChange={(e) => setExerciseLevel(e.target.value)}>
                    <option value="basic">{t('fitness.basic')}</option>
                    <option value="medium">{t('fitness.medium')}</option>
                    <option value="advanced">{t('fitness.advanced')}</option>
                  </select>
                </label>
              </>
            )}
          </div>

          <div>
            <p className="label mb-2">{t('fitness.durationPicker')}</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label={t('fitness.durationPicker')}>
              {DURATIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDuration(mins)}
                  aria-pressed={duration === mins}
                  className={`min-h-10 rounded-full px-4 py-1.5 text-sm font-bold transition ${duration === mins ? 'bg-brand-600 text-white shadow-sm' : 'bg-brand-50 text-brand-800 hover:bg-brand-100'}`}
                >
                  {mins} {t('fitness.minutes')}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="space-y-2">
            {items.map((it) => {
              const cal = calcCaloriesBurned(it.met, weight, duration);
              return (
                <button key={it.id} type="button" onClick={() => setSelectedId(it.id)} aria-pressed={selected?.id === it.id} className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${selected?.id === it.id ? 'border-brand-400 bg-brand-50' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>
                  {it.image && (
                    <SmartImage src={it.image} fallback={IMAGES.yogaFallback} alt={nameFor(it.id)} className="h-14 w-14 shrink-0 rounded-xl" sizes="56px" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-ink-900">{nameFor(it.id)}</p>
                    <p className="mt-1 text-xs text-slate-600">{t('fitness.durationLabel')}: {it.durationMin}-{it.durationMax} {t('fitness.minutes')}</p>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-brand-700">{cal ? `${Math.round(cal)} kcal` : `${it.met} MET`}</span>
                </button>
              );
            })}
          </div>

          {selected && (
            <div className="rounded-2xl border border-brand-100 bg-white p-5">
              {selected.image && (
                <SmartImage src={selected.image} fallback={IMAGES.yogaFallback} alt={nameFor(selected.id)} className="mb-4 h-44 w-full rounded-2xl" sizes="(max-width: 1024px) 100vw, 50vw" />
              )}
              <h4 className="text-xl font-extrabold text-ink-900">{nameFor(selected.id)}</h4>
              <p className="mt-2 text-sm text-slate-700">{textFor(selected.id, 'desc', t('fitness.defaultDesc'))}</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2 text-sm">
                <div className="rounded-xl bg-slate-50 p-3"><p className="font-semibold text-slate-500">{t('fitness.durationLabel')}</p><p className="font-bold text-ink-900">{selected.durationMin}-{selected.durationMax} {t('fitness.minutes')} ({t('fitness.selected')}: {duration} {t('fitness.minutes')})</p></div>
                <div className="rounded-xl bg-slate-50 p-3"><p className="font-semibold text-slate-500">{t('fitness.caloriesBurned')}</p><p className="font-bold text-ink-900">{burned ? `${Math.round(burned)} kcal` : t('fitness.needWeight')}</p></div>
                <div className="rounded-xl bg-slate-50 p-3"><p className="font-semibold text-slate-500">MET</p><p className="font-bold text-ink-900">{selected.met}</p></div>
                <div className="rounded-xl bg-slate-50 p-3"><p className="font-semibold text-slate-500">{t('fitness.intensity')}</p><p className="font-bold text-ink-900">{t(`fitness.intensity_${selected.intensity}`)}</p></div>
                {selected.muscles && (
                  <div className="rounded-xl bg-slate-50 p-3 sm:col-span-2">
                    <p className="font-semibold text-slate-500">{t('fitness.musclesTitle')}</p>
                    <p className="font-bold text-ink-900">{selected.muscles.map(muscleLabel).join(' · ')}</p>
                  </div>
                )}
                {selected.sets && (
                  <>
                    <div className="rounded-xl bg-slate-50 p-3"><p className="font-semibold text-slate-500">{t('fitness.sets')}</p><p className="font-bold text-ink-900">{selected.sets}</p></div>
                    <div className="rounded-xl bg-slate-50 p-3"><p className="font-semibold text-slate-500">{t('fitness.reps')}</p><p className="font-bold text-ink-900">{selected.reps}</p></div>
                    <div className="rounded-xl bg-slate-50 p-3 sm:col-span-2"><p className="font-semibold text-slate-500">{t('fitness.rest')}</p><p className="font-bold text-ink-900">{selected.restSec ? `${selected.restSec} ${t('fitness.seconds')}` : t('common.none')}</p></div>
                  </>
                )}
              </div>
              <div className="mt-4 space-y-3 text-sm">
                <div><p className="font-bold text-ink-900">{t('fitness.instructions')}</p><p className="mt-1 text-slate-700">{textFor(selected.id, 'instructions', t('fitness.defaultInstructions'))}</p></div>
                <div><p className="font-bold text-ink-900">{t('fitness.benefits')}</p><p className="mt-1 text-slate-700">{textFor(selected.id, 'benefits', t('fitness.defaultBenefits'))}</p></div>
                <div><p className="font-bold text-ink-900">{t('fitness.precautions')}</p><p className="mt-1 text-slate-700">{textFor(selected.id, 'precautions', t('fitness.defaultPrecautions'))}</p></div>
              </div>
              <p className="mt-4 text-xs text-slate-500">{t('fitness.calorieFormula')}</p>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5 sm:p-6">
          <h3 className="text-lg font-extrabold text-ink-900 flex items-center gap-2"><Timer size={18} className="text-brand-600" /> {t('fitness.planTitle')}</h3>
          <p className="mt-1 text-sm text-slate-600">{t('fitness.planText')}</p>
          <div className="mt-4 space-y-3">
            {planItems.map((it, idx) => {
              const mins = Math.round((it.durationMin + it.durationMax) / 2);
              const cal = calcCaloriesBurned(it.met, weight, mins);
              return (
                <div key={it.id} className="rounded-2xl bg-slate-50 p-4 text-sm">
                  <p className="font-bold text-ink-900">{idx + 1}. {nameFor(it.id)}</p>
                  <p className="mt-1 text-slate-600">{mins} {t('fitness.minutes')} · {cal ? `${Math.round(cal)} kcal` : `${it.met} MET`} · {t('fitness.intensity')}: {t(`fitness.intensity_${it.intensity}`)}</p>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-slate-500">{t('fitness.planNote')}</p>
        </div>

        <div className="card p-5 sm:p-6">
          <h3 className="text-lg font-extrabold text-ink-900 flex items-center gap-2"><Utensils size={18} className="text-brand-600" /> {t('fitness.postWorkoutTitle')}</h3>
          <p className="mt-1 text-sm text-slate-600">{t('fitness.postWorkoutText')}</p>
          <p className="mt-2 text-xs font-bold text-brand-700">{t('fitness.dietPreference')}: {dietLabel}</p>
          <div className="mt-4 space-y-3">
            {foods.map((f) => (
              <div key={f.id} className="rounded-2xl border border-brand-100 p-4 text-sm">
                <p className="font-bold text-ink-900">{t(f.nameKey)}</p>
                <p className="mt-1 text-slate-600">{f.quantity}</p>
                <p className="mt-1 text-slate-700">{f.calories} kcal · {t('fitness.protein')} {f.protein} g · {t('fitness.carbs')} {f.carbs} g · {t('fitness.fat')} {f.fat} g</p>
                <p className="mt-1 text-xs text-slate-500">{t(f.noteKey)}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-2xl bg-sky-50 p-4 text-sm text-slate-700">
            <p className="font-bold text-ink-900 flex items-center gap-2"><Droplets size={16} className="text-sky-600" /> {t('fitness.hydrationTitle')}</p>
            <p className="mt-1">{t('fitness.hydrationText')}</p>
          </div>
          <p className="mt-3 text-xs text-slate-500">{t('fitness.foodSourceNote')}</p>
        </div>
      </div>

      <div className="flex flex-wrap justify-between gap-3">
        <BackButton onClick={() => navigate('/assessment')} label={t('fitness.backAssessment')} />
        <NextButton onClick={() => navigate('/suggestions')} label={t('fitness.continueDiet')} />
      </div>
    </div>
  );
}
