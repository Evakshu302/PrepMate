const cardClasses =
  'rounded-xl bg-white shadow-card ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800';

export function Card({ className = '', children, ...props }) {
  return (
    <div className={`${cardClasses} ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ className = '', children, ...props }) {
  return (
    <div className={`border-b border-slate-100 px-5 py-4 dark:border-slate-800 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({ className = '', children, ...props }) {
  return (
    <h3 className={`text-base font-semibold text-slate-900 dark:text-slate-100 ${className}`} {...props}>
      {children}
    </h3>
  );
}

export function CardDescription({ className = '', children, ...props }) {
  return (
    <p className={`mt-0.5 text-sm text-slate-500 dark:text-slate-400 ${className}`} {...props}>
      {children}
    </p>
  );
}

export function CardContent({ className = '', children, ...props }) {
  return (
    <div className={`px-5 py-4 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className = '', children, ...props }) {
  return (
    <div className={`border-t border-slate-100 px-5 py-4 dark:border-slate-800 ${className}`} {...props}>
      {children}
    </div>
  );
}
