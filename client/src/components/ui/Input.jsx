import { forwardRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import FormField, { useFieldIds } from './FormField';

const baseFieldClasses =
  'block w-full rounded-lg bg-white px-3 py-2 text-sm text-slate-900 shadow-sm ring-1 ring-inset placeholder:text-slate-400 focus:ring-2 focus:ring-brand-500 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500';

const Input = forwardRef(({ id, label, error, hint, type = 'text', className = '', ...props }, ref) => {
  const { fieldId, hintId, errorId } = useFieldIds(id);
  const isPassword = type === 'password';
  const [showPassword, setShowPassword] = useState(false);
  const resolvedType = isPassword && showPassword ? 'text' : type;

  return (
    <FormField fieldId={fieldId} label={label} error={error} hint={hint} hintId={hintId} errorId={errorId}>
      <div className="relative">
        <input
          ref={ref}
          id={fieldId}
          type={resolvedType}
          aria-invalid={Boolean(error)}
          aria-describedby={[error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined}
          className={`${baseFieldClasses} ${isPassword ? 'pr-10' : ''} ${
            error ? 'ring-danger-500 focus:ring-danger-500 dark:ring-danger-500' : 'ring-slate-300 dark:ring-slate-700'
          } ${className}`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:text-slate-600 dark:hover:text-slate-200"
          >
            {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
          </button>
        )}
      </div>
    </FormField>
  );
});

Input.displayName = 'Input';

export default Input;
