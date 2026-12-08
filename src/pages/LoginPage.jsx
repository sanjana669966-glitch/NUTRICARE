import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { KeyRound, LogIn, UserPlus } from 'lucide-react';
import { Alert, ErrorText } from '../components/UI';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { useAssistant } from '../hooks/useAssistant';

export default function LoginPage() {
  const { t } = useTranslation();
  const { profile, login, registerAccount, demoLogin, busy, demoMode } = useApp();
  const navigate = useNavigate();
  const assistant = useAssistant();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});

  if (profile) return <Navigate to="/dashboard" replace />;

  const change = (field) => (event) => {
    setForm((previous) => ({ ...previous, [field]: event.target.value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  function validate() {
    const next = {};
    if (!form.email.trim()) next.email = t('validation.emailRequired');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = t('validation.emailInvalid');
    if (!form.password) next.password = t('validation.passwordRequired');
    else if (form.password.length < 6) next.password = t('validation.passwordShort');
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  useEffect(() => {
    if (!assistant?.enabled) return undefined;
    return assistant.registerHandler('/login', {
      suppressAutoExplain: false,
      onUserText: async (text, intent) => {
        const n = String(text || '').toLowerCase();
        if (/(demo|try|guest|डेमो|ಡೆಮೋ|డెమో|டெமோ|ഡെമോ|ڈیمو)/.test(n)) {
          assistant.say(t('login.demoSignIn'));
          demoLogin();
          navigate('/');
          return true;
        }
        if (/(sign up|signup|create|register|new account|खाता बन|रजिस्टर|नोंदणी|ಖಾತೆ ರಚ|ఖాతా సృష్ట|கணக்கு உருவாக்க|അക്കൗണ്ട് സൃഷ്ട|اکاؤنٹ بن)/.test(n)) {
          setMode('signup');
          assistant.say(t('auth.create') + '. ' + t('login.subtitle'));
          return true;
        }
        if (/(sign in|login|log in|लॉगिन|ಲಾಗಿನ್|లాగిన్|உள்நுழ|ലോഗിൻ|لاگ ان)/.test(n)) {
          setMode('login');
          assistant.say(t('login.signIn') + '. ' + t('login.subtitle'));
          return true;
        }
        if (intent?.type === 'repeat') {
          assistant.say([t('assistant.explainLogin'), t('assistant.howLogin'), t('assistant.loginAsk')].join(' '));
          return true;
        }
        return false;
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant?.enabled, assistant?.registerHandler, t]);

  async function submit(event) {
    event.preventDefault();
    if (!validate()) return;
    const ok = mode === 'login' ? await login(form.email, form.password) : await registerAccount(form.email, form.password);
    if (ok) navigate(profile ? '/dashboard' : '/');
  }

  return (
    <div className="mx-auto max-w-xl py-4">
      <div className="card p-6 sm:p-8">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <KeyRound size={28} aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-center text-2xl font-extrabold text-ink-900">{t('login.title')}</h1>
        <p className="mt-2 text-center text-sm text-slate-600">{t('login.subtitle')}</p>

        <div className="mt-6 grid grid-cols-2 gap-2 rounded-2xl bg-brand-50 p-1">
          <button type="button" onClick={() => setMode('login')} className={`flex min-h-10 items-center justify-center break-words rounded-xl px-2 py-2.5 text-xs font-bold transition sm:px-3 sm:text-sm ${mode === 'login' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'}`}>
            <LogIn size={15} className="me-1.5 inline" /> {t('login.signIn')}
          </button>
          <button type="button" onClick={() => setMode('signup')} className={`flex min-h-10 items-center justify-center break-words rounded-xl px-2 py-2.5 text-xs font-bold transition sm:px-3 sm:text-sm ${mode === 'signup' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'}`}>
            <UserPlus size={15} className="me-1.5 inline" /> {t('auth.create')}
          </button>
        </div>

        {demoMode && <Alert type="warning" className="mt-4 text-xs">{t('login.demoNote')}</Alert>}

        <form onSubmit={submit} noValidate className="mt-6 grid gap-4">
          <div>
            <label className="label" htmlFor="email">{t('login.email')}</label>
            <input id="email" type="email" className="input" autoComplete="email" value={form.email} onChange={change('email')} placeholder={t('auth.emailPlaceholder')} aria-invalid={Boolean(errors.email)} />
            <ErrorText>{errors.email}</ErrorText>
          </div>
          <div>
            <label className="label" htmlFor="password">{t('login.password')}</label>
            <input id="password" type="password" className="input" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={change('password')} placeholder={t('auth.passwordPlaceholder')} aria-invalid={Boolean(errors.password)} />
            <ErrorText>{errors.password}</ErrorText>
          </div>
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? t('common.loading') : mode === 'login' ? t('login.signIn') : t('auth.create')}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs font-bold text-slate-400">
          <span className="h-px flex-1 bg-slate-200" /> {t('common.or')} <span className="h-px flex-1 bg-slate-200" />
        </div>

        <button type="button" onClick={() => { demoLogin(); navigate('/'); }} className="btn-secondary w-full">
          {t('login.demoSignIn')}
        </button>

        <p className="mt-6 text-center text-sm text-slate-600">
          {t('login.noAccount')} <Link to="/" className="font-bold text-brand-700 hover:underline">{t('login.createOne')}</Link>
        </p>
      </div>
    </div>
  );
}
