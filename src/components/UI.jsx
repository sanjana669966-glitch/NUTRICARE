import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';
import { cn } from '../utils/helpers';

export function Button({ children, variant = 'primary', icon: Icon, className, ...props }) {
  const styles = {
    primary: 'btn-primary',
    secondary: 'btn-secondary',
    ghost: 'btn-ghost',
  };
  return (
    <button className={cn(styles[variant], className)} {...props}>
      {Icon && <Icon size={18} className={props.dir === 'rtl' ? '' : ''} aria-hidden="true" />}
      <span>{children}</span>
    </button>
  );
}

export function BackButton({ onClick, label, className }) {
  const { t, dir } = useTranslation();
  const Arrow = dir === 'rtl' ? ArrowRight : ArrowLeft;
  return (
    <Button variant="secondary" onClick={onClick} className={className} icon={Arrow}>
      {label || t('common.back')}
    </Button>
  );
}

export function NextButton({ onClick, label, disabled, type = 'button', className }) {
  const { t, dir } = useTranslation();
  const Arrow = dir === 'rtl' ? ArrowLeft : ArrowRight;
  return (
    <Button onClick={onClick} type={type} disabled={disabled} className={className} icon={Arrow}>
      {label || t('common.next')}
    </Button>
  );
}

export function SectionHeading({ kicker, title, subtitle, centered = false, className }) {
  return (
    <div className={cn(centered && 'text-center', 'min-w-0 max-w-3xl', className)}>
      {kicker && <p className="section-kicker mb-2 break-words">{kicker}</p>}
      <h2 className="break-words text-2xl font-extrabold tracking-tight text-ink-900 sm:text-3xl">{title}</h2>
      {subtitle && <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">{subtitle}</p>}
    </div>
  );
}

export function Spinner({ label, className }) {
  const { t } = useTranslation();
  return (
    <div className={cn('flex items-center justify-center gap-3 py-8 text-brand-700', className)} role="status">
      <Loader2 className="animate-spin" size={22} aria-hidden="true" />
      <span className="text-sm font-semibold">{label || t('common.loading')}</span>
    </div>
  );
}

export function Alert({ type = 'info', title, children, className }) {
  const styles = {
    info: 'border-brand-200 bg-brand-50 text-brand-900',
    warning: 'notice',
    danger: 'danger-notice',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  };
  const Icon = type === 'danger' || type === 'warning' ? AlertTriangle : type === 'success' ? CheckCircle2 : null;
  return (
    <div className={cn('flex gap-3 rounded-2xl border p-4 text-sm leading-relaxed', styles[type], className)} role={type === 'danger' ? 'alert' : undefined}>
      {Icon && <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />}
      <div>
        {title && <p className="mb-1 font-bold">{title}</p>}
        <div className="[&_p]:my-0">{children}</div>
      </div>
    </div>
  );
}

export function ProgressBar({ value, label, className }) {
  return (
    <div className={className}>
      {label && (
        <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-600">
          <span>{label}</span>
          <span>{Math.min(100, Math.max(0, value))}%</span>
        </div>
      )}
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-brand-100" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600 transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action, className }) {
  return (
    <div className={cn('flex min-w-0 flex-col items-center justify-center rounded-3xl border border-dashed border-brand-200 bg-white/70 px-6 py-14 text-center', className)}>
      {Icon && <div className="mb-4 rounded-2xl bg-brand-50 p-4 text-brand-600"><Icon size={28} aria-hidden="true" /></div>}
      <h3 className="text-lg font-bold text-ink-900">{title}</h3>
      {children && <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function StatPill({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white/80 p-3 shadow-sm">
      {Icon && <span className="rounded-xl bg-brand-50 p-2 text-brand-600"><Icon size={18} /></span>}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p className="text-sm font-bold text-ink-900">{value}</p>
      </div>
    </div>
  );
}

export function ErrorText({ children }) {
  if (!children) return null;
  return (
    <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-red-600" role="alert">
      <XCircle size={13} aria-hidden="true" /> {children}
    </p>
  );
}
