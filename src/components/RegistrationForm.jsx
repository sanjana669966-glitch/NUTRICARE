import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, LockKeyhole, ShieldCheck, UserRound } from 'lucide-react';
import LanguageSelector from './LanguageSelector';
import { ErrorText, Alert } from './UI';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';

const initial = { fullName: '', age: '', gender: '', weight: '' };

export default function RegistrationForm() {
  const { t } = useTranslation();
  const { registerProfile, busy } = useApp();
  const navigate = useNavigate();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});

  const change = (field) => (event) => {
    setValues((previous) => ({ ...previous, [field]: event.target.value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  function validate() {
    const next = {};
    const name = values.fullName.trim();
    const age = Number(values.age);
    const weight = Number(values.weight);
    if (!name) next.fullName = t('validation.nameRequired');
    else if (name.length < 2) next.fullName = t('validation.nameShort');
    if (!values.age) next.age = t('validation.ageRequired');
    else if (!Number.isInteger(age) || age < 1 || age > 120) next.age = t('validation.ageRange');
    if (!values.gender) next.gender = t('validation.genderRequired');
    if (!values.weight) next.weight = t('validation.weightRequired');
    else if (!Number.isFinite(weight) || weight < 2 || weight > 400) next.weight = t('validation.weightRange');
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(event) {
    event.preventDefault();
    if (!validate()) return;
    const ok = await registerProfile({
      fullName: values.fullName.trim(),
      age: Number(values.age),
      gender: values.gender,
      weight: Number(values.weight),
      language: undefined,
    });
    if (ok) navigate('/dashboard');
  }

  return (
    <div className="card p-5 sm:p-7" id="register">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <p className="section-kicker mb-1">NUTRICARE</p>
          <h2 className="text-xl font-extrabold text-ink-900 sm:text-2xl">{t('home.registerTitle')}</h2>
          <p className="mt-1 text-sm text-slate-600">{t('home.registerSubtitle')}</p>
        </div>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <UserRound size={21} aria-hidden="true" />
        </span>
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-brand-50/70 p-3">
        <span className="text-xs font-bold text-brand-900">{t('nav.language')}</span>
        <LanguageSelector variant="hero" />
      </div>

      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="fullName">{t('home.fullName')} <span className="text-red-500">*</span></label>
          <input id="fullName" className="input" value={values.fullName} onChange={change('fullName')} placeholder={t('home.fullNamePlaceholder')} autoComplete="name" aria-invalid={Boolean(errors.fullName)} />
          <ErrorText>{errors.fullName}</ErrorText>
        </div>

        <div>
          <label className="label" htmlFor="age">{t('home.age')} <span className="text-red-500">*</span></label>
          <input id="age" className="input" type="number" inputMode="numeric" min="1" max="120" value={values.age} onChange={change('age')} placeholder={t('home.agePlaceholder')} aria-invalid={Boolean(errors.age)} />
          <ErrorText>{errors.age}</ErrorText>
        </div>

        <div>
          <label className="label" htmlFor="weight">{t('home.weight')} <span className="text-red-500">*</span></label>
          <input id="weight" className="input" type="number" inputMode="decimal" min="2" max="400" step="0.1" value={values.weight} onChange={change('weight')} placeholder={t('home.weightPlaceholder')} aria-invalid={Boolean(errors.weight)} />
          <ErrorText>{errors.weight}</ErrorText>
        </div>

        <div className="sm:col-span-2">
          <label className="label" htmlFor="gender">{t('home.gender')} <span className="text-red-500">*</span></label>
          <select id="gender" className="input" value={values.gender} onChange={change('gender')} aria-invalid={Boolean(errors.gender)}>
            <option value="">{t('home.genderPlaceholder')}</option>
            <option value="male">{t('home.male')}</option>
            <option value="female">{t('home.female')}</option>
            <option value="other">{t('home.other')}</option>
            <option value="prefer-not">{t('home.preferNot')}</option>
          </select>
          <ErrorText>{errors.gender}</ErrorText>
        </div>

        <button type="submit" disabled={busy} className="btn-primary sm:col-span-2 w-full text-sm sm:text-base">
          {busy ? t('common.loading') : t('home.continueBtn')}
          {!busy && <ArrowRight size={17} className={t('meta.appName') ? '' : ''} aria-hidden="true" />}
        </button>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-brand-100 pt-4 text-sm">
        <p className="text-slate-600">
          {t('home.haveAccount')} <Link to="/login" className="font-bold text-brand-700 underline-offset-2 hover:underline">{t('home.loginNow')}</Link>
        </p>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <LockKeyhole size={13} aria-hidden="true" /> {t('home.trust3')}
        </span>
      </div>

      <Alert type="info" className="mt-4 text-xs">
        <span className="flex items-start gap-2"><ShieldCheck size={15} className="mt-0.5 shrink-0" aria-hidden="true" /> {t('home.demoHint')}</span>
      </Alert>
    </div>
  );
}
