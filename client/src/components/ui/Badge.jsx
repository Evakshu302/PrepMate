const tones = {
  gray: 'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
  primary: 'bg-brand-50 text-brand-700 ring-brand-100 dark:bg-brand-600/15 dark:text-brand-100 dark:ring-brand-600/30',
  success: 'bg-success-50 text-success-700 ring-emerald-100 dark:bg-success-500/15 dark:text-emerald-300 dark:ring-success-500/30',
  warning: 'bg-warning-50 text-warning-700 ring-amber-100 dark:bg-warning-500/15 dark:text-amber-300 dark:ring-warning-500/30',
  danger: 'bg-danger-50 text-danger-700 ring-red-100 dark:bg-danger-500/15 dark:text-red-300 dark:ring-danger-500/30',
  easy: 'bg-success-50 text-success-700 ring-emerald-100 dark:bg-success-500/15 dark:text-emerald-300 dark:ring-success-500/30',
  medium: 'bg-warning-50 text-warning-700 ring-amber-100 dark:bg-warning-500/15 dark:text-amber-300 dark:ring-warning-500/30',
  hard: 'bg-danger-50 text-danger-700 ring-red-100 dark:bg-danger-500/15 dark:text-red-300 dark:ring-danger-500/30',
};

const sizes = {
  sm: 'px-2 py-0.5 text-xs',
  md: 'px-2.5 py-1 text-sm',
};

export default function Badge({ tone = 'gray', size = 'md', className = '', children, ...props }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium ring-1 ring-inset ${tones[tone] ?? tones.gray} ${sizes[size] ?? sizes.md} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
