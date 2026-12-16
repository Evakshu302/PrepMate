import { forwardRef } from 'react';
import FormField, { useFieldIds } from './FormField';

const Textarea = forwardRef(({ id, label, error, hint, rows = 4, className = '', ...props }, ref) => {
  const { fieldId, hintId, errorId } = useFieldIds(id);

  return (
    <FormField fieldId={fieldId} label={label} error={error} hint={hint} hintId={hintId} errorId={errorId}>
      <textarea
        ref={ref}
        id={fieldId}
        rows={rows}
        aria-invalid={Boolean(error)}
        aria-describedby={[error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined}
        className={`block w-full rounded-lg bg-white px-3 py-2 text-sm text-slate-900 shadow-sm ring-1 ring-inset placeholder:text-slate-400 focus:ring-2 focus:ring-brand-500 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 ${
          error ? 'ring-danger-500 focus:ring-danger-500 dark:ring-danger-500' : 'ring-slate-300 dark:ring-slate-700'
        } ${className}`}
        {...props}
      />
    </FormField>
  );
});

Textarea.displayName = 'Textarea';

export default Textarea;
