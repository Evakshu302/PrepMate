import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import { authApi, getApiErrorMessage } from '../../api/auth';
import { validateEmail } from '../../utils/validators';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [devResetToken, setDevResetToken] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const emailErr = validateEmail(email);
    if (emailErr) {
      setFieldError(emailErr);
      return;
    }
    setFieldError('');
    setFormError('');
    setSuccessMessage('');
    setDevResetToken('');
    setSubmitting(true);
    try {
      const result = await authApi.forgotPassword(email.trim());
      setSuccessMessage(result.message || 'If an account exists for that email, a password reset link has been sent.');
      if (result.devResetToken) setDevResetToken(result.devResetToken);
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Could not request a password reset. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardContent className="px-6 py-8">
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-600/15 dark:text-brand-100">
            <KeyRound className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-bold tracking-tight">Reset your password</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Enter the email you registered with and we will send you a reset link.
          </p>
        </div>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
          {formError && <Alert tone="error">{formError}</Alert>}
          {successMessage && (
            <Alert tone="success">
              {successMessage}
              {devResetToken && (
                <>
                  {' '}
                  <Link
                    to={`/reset-password?token=${encodeURIComponent(devResetToken)}`}
                    className="font-semibold underline"
                  >
                    Continue to reset your password
                  </Link>{' '}
                  (shown only in development — email delivery is not configured yet)
                </>
              )}
            </Alert>
          )}
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldError}
          />
          <Button type="submit" fullWidth loading={submitting}>
            Send reset link
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          <Link to="/login" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
            Back to log in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
