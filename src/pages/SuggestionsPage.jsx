import { useEffect } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  Activity, Apple, Baby, CalendarClock, Carrot, CheckCircle2, Coffee, Droplets, Egg, Fish,
  Gauge, HeartHandshake, HeartPulse, Info, Leaf, Milk, Moon, MoonStar, Nut, Scale, Salad,
  Sandwich, Sparkles, Sun, Sunrise, Sunset, User, Utensils, Wheat,
} from 'lucide-react';
import SmartImage from '../components/SmartImage';
import { Alert, BackButton, NextButton, SectionHeading } from '../components/UI';
import { useTranslation } from '../hooks/useTranslation';
import { useAssistant } from '../hooks/useAssistant';
import { useApp } from '../hooks/useApp';
import { FOOD_PREFERENCE_KEYS, getSector } from '../data/sectors';
import { IMAGES } from '../data/images';
import {
  AGE_BANDS, EATING_STYLES, FOOD_FALLBACK, FOOD_META, KIDS_SNACKS, KIDS_SNACK_IMAGE,
  MEAL_SCHEDULE, SECTOR_FOODS, getAgeBand, getAgeStatus, getCoreFoods, getDailyPlan,
  getFoodImage, getFoodTiming, getMealItems, getPortion, getSectorFoods, getWeightBand,
  normalizeStyle,
} from '../data/dietPlan';
import { buildDietPlan, buildUnderstanding } from '../utils/helpers';

const ICONS = {
  Apple, Leaf, CupSoda: Coffee, Nut, Egg, Milk, Wheat, UtensilsCrossed: Utensils, Carrot,
  Sunrise, Sun, Coffee, Utensils, Moon, MoonStar, Fish, Droplets, Gauge, Activity,
  HeartPulse, Baby, User, HeartHandshake, Scale, Sparkles, Salad, Sandwich, CalendarClock,
};

function IconFor({ name, size = 16, className }) {
  const Icon = typeof name === 'function' ? name : (ICONS[name] || Leaf);
  return <Icon size={size} className={className} aria-hidden="true" />;
}

const PREF_LABELS = {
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

function FoodCard({ id, portion, image, label, portionLabel, calorieLabel, benefit, timing }) {
  return (
    <article className="card min-w-0 overflow-hidden">
      <div className="flex gap-3 p-3">
        <SmartImage
          src={image}
          fallback={FOOD_FALLBACK}
          alt={label}
          className="h-20 w-20 shrink-0 rounded-xl"
          sizes="80px"
        />
        <div className="min-w-0 flex-1">
          <h4 className="break-words text-sm font-extrabold text-ink-900">{label}</h4>
          <p className="mt-1 break-words text-xs font-extrabold text-brand-700">{portionLabel}</p>
          <p className="text-[11px] font-semibold text-slate-600">{calorieLabel}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{benefit}</p>
          <p className="mt-1 text-[10px] font-semibold text-slate-500">{timing}</p>
        </div>
      </div>
    </article>
  );
}

function MealFoodRow({ image, label, portionLabel, calorieLabel, benefit, timing }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-brand-100 bg-white p-2">
      <SmartImage src={image} fallback={FOOD_FALLBACK} alt={label} className="h-12 w-12 shrink-0 rounded-lg" sizes="48px" />
      <div className="min-w-0 flex-1">
        <p className="break-words text-xs font-extrabold text-ink-900">{label}</p>
        <p className="break-words text-[11px] font-semibold text-brand-700">{portionLabel} · {calorieLabel}</p>
        <p className="mt-0.5 break-words text-[10px] leading-snug text-slate-500">{benefit} · {timing}</p>
      </div>
    </div>
  );
}

export default function SuggestionsPage() {
  const { t, language } = useTranslation();
  const { profile, draft, updateDraft } = useApp();
  const navigate = useNavigate();
  const assistant = useAssistant();
  const sector = getSector(draft.sectorId);

  useEffect(() => {
    if (!assistant?.enabled) return undefined;
    return assistant.registerHandler('/suggestions', {
      suppressAutoExplain: false,
      onUserText: async (text, intent) => {
        if (intent?.type === 'repeat') { assistant.say([t('assistant.explainSuggestions'), t('assistant.howSuggestions')].join(' ')); return true; }
        return false;
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant?.enabled, assistant?.registerHandler, t]);

  if (!sector) return <Navigate to="/sectors" replace />;

  const id = sector.id;
  const understanding = buildUnderstanding(t, id);
  const diet = buildDietPlan(t, id);
  const prefs = draft.foodPreferences || [];
  const food = (foodId) => t(`suggestions.enhanced.foods.${foodId}`);
  const note = (path, variables) => t(`suggestions.enhanced.${path}`, variables);

  // Step 5 owns this value only. No other step's state or storage shape changes.
  const styleId = normalizeStyle(draft.dietPattern);
  const style = EATING_STYLES.find((item) => item.id === styleId) || EATING_STYLES[0];
  const ageBand = getAgeBand(profile?.age);
  const ageStatus = getAgeStatus(profile?.age);
  const hasAgePortions = Boolean(ageBand);
  const weightBand = getWeightBand(profile?.weight);
  const styleName = draft.dietPattern ? t(`suggestions.enhanced.styles.${styleId}`) : note('patternNone');
  const ageGroupLabel = hasAgePortions ? note(`ageGroups.${ageBand}`) : note('ageGroups.unknown');

  const getPortionForSnack = (foodId) => getPortion(foodId, ageBand);
  const portionLabel = (portion) => t(`suggestions.enhanced.units.${portion.unitKey}`, { amount: portion.amount });
  const calorieLabel = (kcal) => note('approxKcal', { kcal });
  const benefitFor = (foodId) => note(`benefits.${FOOD_META[foodId]?.benefit || 'grains'}`);
  const timingFor = (foodId) => getFoodTiming(foodId).map((mealId) => note(`meals.${mealId}`)).join(' · ');

  const dailyPlan = hasAgePortions ? getDailyPlan(styleId, ageBand) : null;
  const coreFoods = hasAgePortions ? getCoreFoods(styleId, ageBand) : [];
  const sectorFoods = hasAgePortions ? getSectorFoods(id, styleId, ageBand) : [];

  function togglePref(key) {
    const next = prefs.includes(key) ? prefs.filter((item) => item !== key) : [...prefs, key];
    updateDraft({ foodPreferences: next });
  }

  function selectStyle(next) {
    if (next !== draft.dietPattern) updateDraft({ dietPattern: next });
  }

  const mealBlocks = [
    { key: 'morning', icon: Sun, title: t('suggestions.morning'), items: diet.morning, color: 'bg-amber-50 text-amber-700' },
    { key: 'lunch', icon: CalendarClock, title: t('suggestions.lunch'), items: diet.lunch, color: 'bg-emerald-50 text-emerald-700' },
    { key: 'evening', icon: Sunset, title: t('suggestions.evening'), items: diet.evening, color: 'bg-orange-50 text-orange-700' },
    { key: 'night', icon: Moon, title: t('suggestions.night'), items: diet.night, color: 'bg-indigo-50 text-indigo-700' },
  ];

  const personalCards = [
    {
      key: 'age', icon: 'Baby', label: t('home.age'),
      value: profile?.age ? `${profile.age} · ${ageGroupLabel}` : '—',
      body: note(`ageNotes.${ageStatus}`),
      active: hasAgePortions,
    },
    {
      key: 'weight', icon: 'Scale', label: t('home.weight'),
      value: profile?.weight ? `${profile.weight} kg` : '—',
      body: t(`suggestions.enhanced.weightNotes.${weightBand || 'unknown'}`),
      active: Boolean(weightBand),
    },
    {
      key: 'style', icon: style.icon, label: note('patternSelected'),
      value: styleName,
      body: t('suggestions.enhanced.patternNote', { pattern: styleName }),
      active: Boolean(draft.dietPattern),
    },
    {
      key: 'sector', icon: 'HeartPulse', label: note('sectorSelected'),
      value: t(`sector.${id}.title`),
      body: t('suggestions.enhanced.sectorNote', { sector: t(`sector.${id}.title`) }),
      active: true,
    },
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

      {/* NEW — exact age group from the Home Page registration, no new input. */}
      <section className="card p-5 sm:p-7" aria-labelledby="step5-age-title">
        <h2 id="step5-age-title" className="text-xl font-extrabold text-ink-900">{note('ageGroupTitle')}</h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          {note('ageGroupSubtitle', { age: profile?.age ?? '—', group: ageGroupLabel })}
        </p>
        {hasAgePortions ? (
          <>
            <div className="mt-4 flex flex-wrap gap-2">
              {AGE_BANDS.map((band) => (
                <span
                  key={band.id}
                  className={`flex min-h-11 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${band.id === ageBand ? 'border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-200' : 'border-slate-200 bg-white text-slate-600'}`}
                  aria-current={band.id === ageBand ? 'true' : undefined}
                >
                  <IconFor name={band.icon} size={15} />
                  {note(`ageGroups.${band.id}`)}
                </span>
              ))}
            </div>
            <p className="mt-3 break-words text-xs text-slate-500">{note('activityNote')}</p>
            {ageStatus === 'child' && <Alert type="info" className="mt-3">{note('childSafetyNote')}</Alert>}
          </>
        ) : (
          <Alert type="warning" className="mt-4">{note(ageStatus === 'under5' ? 'under5Note' : 'ageNotes.unknown')}</Alert>
        )}
      </section>

      {/* Eating style is stored in Step 5's draft only. */}
      <section className="card p-5 sm:p-7" aria-labelledby="step5-style-title">
        <h2 id="step5-style-title" className="text-xl font-extrabold text-ink-900">{note('patternTitle')}</h2>
        <p className="mt-1 text-sm text-slate-600">{note('patternSubtitle')}</p>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {EATING_STYLES.map((item) => {
            const active = styleId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectStyle(item.id)}
                aria-pressed={active}
                className={`flex min-h-11 flex-col gap-3 rounded-2xl border p-4 text-start transition ${active ? `${item.color} ring-2 ring-brand-400` : 'border-slate-200 bg-white text-slate-700 hover:border-brand-200 hover:bg-brand-50/40'}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2 font-extrabold">
                    <IconFor name={item.icon} size={18} />
                    <span className="break-words">{t(`suggestions.enhanced.styles.${item.id}`)}</span>
                  </span>
                  {active && <CheckCircle2 size={18} className="shrink-0 text-brand-600" aria-hidden="true" />}
                </span>
                <span className="text-xs leading-relaxed opacity-80">{t(`suggestions.enhanced.styleDescriptions.${item.id}`)}</span>
                <span className="flex flex-wrap gap-1.5">
                  {item.foods.slice(0, 5).map((key) => (
                    <span key={key} className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${item.chip}`}>{food(key)}</span>
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-4 text-xs text-slate-500">{note('patternHint')}</p>
      </section>

      <section className="card p-5 sm:p-7">
        <h2 className="text-xl font-extrabold text-ink-900">{t('suggestions.preferenceTitle')}</h2>
        <p className="mt-1 text-sm text-slate-600">{t('suggestions.preferenceSubtitle')}</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FOOD_PREFERENCE_KEYS.map((item) => {
            const active = prefs.includes(item.key);
            const display = PREF_LABELS[item.key]?.[language] || PREF_LABELS[item.key]?.en || item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => togglePref(item.key)}
                className={`flex min-h-11 items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-sm font-bold transition ${active ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-slate-200 text-slate-700 hover:bg-brand-50/40'}`}
                aria-pressed={active}
              >
                <span className="flex min-w-0 items-center gap-2 break-words"><IconFor name={item.icon} /> {display}</span>
                {active && <CheckCircle2 size={16} className="text-brand-600" />}
              </button>
            );
          })}
        </div>
        <p className="mt-4 text-xs text-slate-500">{t('suggestions.selectedLabel')}: {prefs.length ? prefs.length : t('suggestions.noPrefs')}</p>
      </section>

      {/* Seven-slot timetable with exact timings, age portions and meal totals. */}
      <section className="space-y-4" aria-labelledby="step5-timetable-title">
        <div id="step5-timetable-title">
          <SectionHeading title={note('timetableTitle')} subtitle={note('timetableSubtitle')} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {MEAL_SCHEDULE.map((meal) => {
            const options = meal.options[styleId] || meal.options.vegetarian;
            const pickId = ageBand ? meal.picks[ageBand] : null;
            const items = hasAgePortions ? getMealItems(meal.id, styleId, ageBand) : [];
            const mealTotal = items.reduce((sum, item) => sum + item.portion.kcal, 0);
            return (
              <article key={meal.id} className="card min-w-0 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-100 bg-brand-50/40 p-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${meal.color}`}>
                      <IconFor name={meal.icon} size={20} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="break-words text-base font-extrabold text-ink-900">{t(`suggestions.enhanced.meals.${meal.id}`)}</h3>
                      {meal.optional && <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{note('optional')}</span>}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white px-3 py-1.5 text-end shadow-sm">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{note('timeLabel')}</p>
                    <p className="whitespace-nowrap text-sm font-extrabold text-brand-700" dir="ltr">{meal.time}</p>
                  </div>
                </div>
                <div className="p-4">
                  <div className="flex flex-wrap gap-2">
                    {options.map((key) => (
                      <span key={key} className="rounded-xl border border-brand-100 bg-white px-3 py-1.5 text-xs font-bold text-slate-700">
                        {food(key)}
                      </span>
                    ))}
                  </div>
                  {pickId && options.includes(pickId) && (
                    <p className="mt-3 flex flex-wrap items-center gap-1.5 rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-900">
                      <Sparkles size={14} className="shrink-0 text-brand-600" aria-hidden="true" />
                      <span className="font-bold">{note('personalPick')}:</span>
                      <span className="font-extrabold">{food(pickId)}</span>
                    </p>
                  )}
                  {hasAgePortions ? (
                    <div className="mt-3 space-y-2">
                      {items.map((item) => (
                        <MealFoodRow
                          key={item.id}
                          image={getFoodImage(item.id)}
                          label={food(item.id)}
                          portionLabel={portionLabel(item.portion)}
                          calorieLabel={calorieLabel(item.portion.kcal)}
                          benefit={benefitFor(item.id)}
                          timing={timingFor(item.id)}
                        />
                      ))}
                      <p className="rounded-xl bg-brand-50/70 px-3 py-2 text-xs font-extrabold text-brand-800">
                        {note('mealTotalLabel')}: {calorieLabel(mealTotal)}
                      </p>
                    </div>
                  ) : (
                    <Alert type="info" className="mt-3 text-xs">{note(ageStatus === 'under5' ? 'under5Note' : 'ageNotes.unknown')}</Alert>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Approximate daily total — an estimate, never a fixed target. */}
      <section className="card p-5 sm:p-7" aria-labelledby="step5-daily-title">
        <h2 id="step5-daily-title" className="text-xl font-extrabold text-ink-900">{note('dailyTitle')}</h2>
        {dailyPlan ? (
          <>
            <p className="mt-2 text-base font-extrabold text-brand-700">{note('dailyTotal', { kcal: dailyPlan.total })}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {dailyPlan.meals.map((meal) => (
                <div key={meal.id} className="flex items-center justify-between gap-2 rounded-xl border border-brand-100 bg-white px-3 py-2 text-xs">
                  <span className="flex min-w-0 items-center gap-2 font-bold text-slate-700">
                    <IconFor name={meal.icon} size={14} className="shrink-0 text-brand-600" />
                    <span className="break-words">{note(`meals.${meal.id}`)}</span>
                  </span>
                  <span className="shrink-0 font-extrabold text-brand-700">{calorieLabel(meal.total)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-2">
              <Alert type="info">{note('dailyNote')}</Alert>
              <Alert type="warning">{note('variationNote')}</Alert>
              <Alert type="warning">{note('safetyNote')}</Alert>
              {ageStatus === 'child' && <Alert type="info">{note('childSafetyNote')}</Alert>}
            </div>
          </>
        ) : (
          <Alert type="warning" className="mt-3">{note(ageStatus === 'under5' ? 'under5Note' : 'ageNotes.unknown')}</Alert>
        )}
      </section>

      {/* Kids' snacks with photos, names, portions and short benefits. */}
      <section className="space-y-4" aria-labelledby="step5-kids-title">
        <div id="step5-kids-title">
          <SectionHeading title={note('kidsTitle')} subtitle={note('kidsSubtitle')} />
        </div>
        <div className="card overflow-hidden">
          <SmartImage
            src={KIDS_SNACK_IMAGE}
            fallback={FOOD_FALLBACK}
            alt={note('kidsTitle')}
            className="h-32 sm:h-40"
            imgClassName="h-full w-full object-cover"
            sizes="(max-width: 640px) 100vw, 1000px"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {KIDS_SNACKS.map((snack) => (
            <article key={snack.id} className="card min-w-0 overflow-hidden">
              <SmartImage
                src={snack.image}
                fallback={FOOD_FALLBACK}
                alt={food(snack.id)}
                className="h-32 sm:h-36"
                imgClassName="h-full w-full object-cover"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              />
              <div className="p-4">
                <h4 className="break-words text-sm font-extrabold text-ink-900">{food(snack.id)}</h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{t(`suggestions.enhanced.snackBenefits.${snack.id}`)}</p>
                {hasAgePortions && FOOD_META[snack.id] && (
                  <p className="mt-2 break-words text-xs font-extrabold text-brand-700">
                    {portionLabel(getPortionForSnack(snack.id))} · {calorieLabel(getPortionForSnack(snack.id).kcal)}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Food library: quantity, calories, benefits and timing for each food group. */}
      <section className="space-y-4" aria-labelledby="step5-foods-title">
        <div id="step5-foods-title">
          <SectionHeading title={note('foodLibraryTitle')} subtitle={note('foodLibrarySubtitle')} />
        </div>
        {hasAgePortions ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {coreFoods.map((item) => (
              <FoodCard
                key={item.id}
                id={item.id}
                portion={item.portion}
                image={getFoodImage(item.id)}
                label={food(item.id)}
                portionLabel={portionLabel(item.portion)}
                calorieLabel={calorieLabel(item.portion.kcal)}
                benefit={benefitFor(item.id)}
                timing={timingFor(item.id)}
              />
            ))}
          </div>
        ) : (
          <Alert type="warning">{note(ageStatus === 'under5' ? 'under5Note' : 'ageNotes.unknown')}</Alert>
        )}
      </section>

      {/* All six existing sectors represented; the selected one is highlighted. */}
      <section className="card p-5 sm:p-7" aria-labelledby="step5-sector-title">
        <h2 id="step5-sector-title" className="text-xl font-extrabold text-ink-900">{note('sectorTitle')}</h2>
        <p className="mt-1 text-sm text-slate-600">{note('sectorSubtitle')}</p>
        <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SECTOR_FOODS.map((item) => {
            const active = item.id === id;
            return (
              <div
                key={item.id}
                aria-current={active ? 'true' : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold ${active ? `${item.color} border-current ring-2 ring-brand-300` : 'border-slate-200 bg-white text-slate-600'}`}
              >
                <IconFor name={item.icon} size={16} />
                <span className="min-w-0 break-words">{t(`sector.${item.id}.title`)}</span>
                {active && <CheckCircle2 size={15} className="ms-auto shrink-0" aria-hidden="true" />}
              </div>
            );
          })}
        </div>
        <div className="mt-4 rounded-2xl border border-brand-100 bg-brand-50/60 p-4">
          <p className="text-xs font-extrabold uppercase tracking-wide text-brand-700">{note('sectorSelected')}</p>
          <p className="mt-1 font-extrabold text-ink-900">{t(`sector.${id}.title`)}</p>
          <p className="mt-2 break-words text-sm leading-relaxed text-slate-700">{t(`suggestions.enhanced.sectorSuggestions.${id}`)}</p>
        </div>
        {hasAgePortions && sectorFoods.length > 0 && (
          <div className="mt-5">
            <h3 className="text-sm font-extrabold text-ink-900">{note('sectorPortionTitle', { sector: t(`sector.${id}.title`) })}</h3>
            <p className="mt-1 text-xs text-slate-600">{note('sectorPortionSubtitle')}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {sectorFoods.map((item) => (
                <FoodCard
                  key={item.id}
                  id={item.id}
                  portion={item.portion}
                  image={getFoodImage(item.id)}
                  label={food(item.id)}
                  portionLabel={portionLabel(item.portion)}
                  calorieLabel={calorieLabel(item.portion.kcal)}
                  benefit={benefitFor(item.id)}
                  timing={timingFor(item.id)}
                />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Personalisation from existing profile + Step 5 choices. */}
      <section className="card p-5 sm:p-7" aria-labelledby="step5-personal-title">
        <h2 id="step5-personal-title" className="text-xl font-extrabold text-ink-900">{note('personalTitle')}</h2>
        <p className="mt-1 text-sm text-slate-600">{note('personalSubtitle')}</p>
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {personalCards.map((item) => (
            <article key={item.key} className={`rounded-2xl border p-4 ${item.active ? 'border-brand-200 bg-brand-50/40' : 'border-slate-200 bg-white'}`}>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">{item.label}</p>
                <span className={`grid h-9 w-9 place-items-center rounded-xl ${item.active ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-500'}`}>
                  <IconFor name={item.icon} size={17} />
                </span>
              </div>
              <p className="mt-1 break-words text-base font-extrabold text-ink-900">{item.value}</p>
              <p className="mt-2 break-words text-xs leading-relaxed text-slate-700">{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionHeading title={t('suggestions.dietTitle')} subtitle={t('suggestions.dietSubtitle')} />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {mealBlocks.map((block) => (
            <article key={block.key} className="card p-5">
              <div className="mb-3 flex items-center gap-3">
                <span className={`grid h-11 w-11 place-items-center rounded-2xl ${block.color}`}><IconFor name={block.icon} size={20} /></span>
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton onClick={() => navigate('/fitness')} label={t('suggestions.backFitness')} />
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/doctor" className="btn-ghost text-xs">{t('suggestions.doctorLink')}</Link>
          <NextButton onClick={() => navigate('/dashboard')} label={t('suggestions.continueDashboard')} />
        </div>
      </div>
    </div>
  );
}
