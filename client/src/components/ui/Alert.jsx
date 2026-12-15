import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const tones = {
  success: {
    classes: 'bg-success-50 text-success-700 ring-emerald-200 dark:bg-success-500/10 dark:text-emerald-300 dark:ring-success-500/30',
    Icon: CheckCircle2,
  },
  error: {
    classes: 'bg-danger-50 text-danger-700 ring-red-200 dark:bg-danger-500/10 dark:text-red-300 dark:ring-danger-500/30',
    Icon: AlertCircle,
  },
  warning: {
    classes: 'bg-warning-50 text-warning-700 ring-amber-200 dark:bg-warning-500/10 dark:text-amber-300 dark:ring-warning-500/30',
    Icon: AlertTriangle,
  },
  info: {
    classes: 'bg-brand-50 text-brand-700 ring-brand-100 dark:bg-brand-600/10 dark:text-brand-100 dark:ring-brand-600/30',
    Icon: Info,
  },
};

export default function Alert({ tone = 'info', title, onClose, className = '', children, ...props }) {
  const { classes, Icon } = tones[tone] ?? tones.info;

  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-3 rounded-lg px-4 py-3 ring-1 ring-inset ${classes} ${className}`} {...props}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="text-sm font-semibold">{title}</p>}
        {children && <div className="mt-0.5 text-sm">{children}</div>}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss"
          className="shrink-0 rounded-md p-0.5 opacity-70 transition-opacity hover:opacity-100"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
