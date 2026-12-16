import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

const variants = {
  primary:
    'bg-brand-600 text-white shadow-sm hover:bg-brand-700 disabled:bg-brand-600/60 dark:bg-brand-600 dark:hover:bg-brand-500',
  secondary:
    'bg-white text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 disabled:opacity-60 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800',
  ghost: 'text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:text-slate-200 dark:hover:bg-slate-800',
  danger: 'bg-danger-600 text-white shadow-sm hover:bg-danger-700 disabled:opacity-60',
};

const sizes = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
  lg: 'h-11 px-5 text-base',
};

const Button = forwardRef(
  ({ variant = 'primary', size = 'md', loading = false, fullWidth = false, className = '', to, children, ...props }, ref) => {
    const classes = [
      'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors',
      'disabled:cursor-not-allowed disabled:opacity-60',
      variants[variant],
      sizes[size],
      fullWidth ? 'w-full' : '',
      className,
    ].join(' ');

    if (to && !loading && !props.disabled) {
      return (
        <Link ref={ref} to={to} className={classes} {...props}>
          {children}
        </Link>
      );
    }

    return (
      <button ref={ref} type={props.type ?? (to ? 'button' : undefined)} disabled={loading || props.disabled} className={classes} {...props}>
        {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />}
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';

export default Button;
