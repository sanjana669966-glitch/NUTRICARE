import { useEffect, useRef, useState } from 'react';
import { Check, Globe2 } from 'lucide-react';
import { LANGUAGES } from '../data/languages';
import { useTranslation } from '../hooks/useTranslation';
import { cn } from '../utils/helpers';

export default function LanguageSelector({ variant = 'navbar' }) {
  const { language, setLanguage, t } = useTranslation();
  const [open, setOpen] = useState(false);
  const wrapper = useRef(null);

  useEffect(() => {
    const close = (event) => {
      if (wrapper.current && !wrapper.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <div className="relative" ref={wrapper}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('nav.language')}
        className={cn(
          'flex min-h-10 items-center gap-1.5 rounded-full border border-brand-200 bg-white px-2.5 py-2 text-[11px] font-bold text-brand-800 shadow-sm transition hover:bg-brand-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 sm:gap-2 sm:px-3 sm:text-xs',
          variant === 'hero' && 'border-white/70 bg-white/90 px-4 py-2.5 text-sm shadow-card',
        )}
      >
        <Globe2 size={16} className="shrink-0" aria-hidden="true" />
        <span className={cn(variant === 'navbar' && 'hidden min-[360px]:inline')}>
          {LANGUAGES.find((item) => item.code === language)?.label}
        </span>
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={t('nav.language')}
          className="absolute end-0 top-[calc(100%+8px)] z-50 w-36 overflow-hidden rounded-2xl border border-brand-100 bg-white p-1.5 shadow-soft animate-fade-up sm:w-48"
        >
          {LANGUAGES.map((item) => (
            <li key={item.code}>
              <button
                type="button"
                role="option"
                aria-selected={language === item.code}
                onClick={() => {
                  setLanguage(item.code);
                  setOpen(false);
                }}
                className={cn(
                  'flex min-h-10 w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-xs font-semibold transition hover:bg-brand-50 sm:text-sm',
                  language === item.code ? 'bg-brand-50 text-brand-700' : 'text-ink-700',
                )}
              >
                <span>{item.label}</span>
                {language === item.code && <Check size={15} className="shrink-0" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
