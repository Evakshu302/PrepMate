import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import { useAuth } from '../../contexts/AuthContext';
import { authApi, getApiErrorMessage } from '../../api/auth';
import { validateConfirmPassword, validatePassword } from '../../utils/validators';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [token] = useState(() => searchParams.get('token') || '');
  const { applySession } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (searchParams.has('token')) {
      navigate('/reset-password', { replace: true });
    }
  }, [searchParams, navigate]);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = {};
    const pwErr = validatePassword(newPassword);
    if (pwErr) errors.newPassword = pwErr;
    const confirmErr = validateConfirmPassword(newPassword, confirmPassword, 'Please confirm your new password');
    if (confirmErr) errors.confirmPassword = confirmErr;
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setFormError('');
    setSubmitting(true);
    try {
      const result = await authApi.resetPassword(token, newPassword);
      applySession(result.accessToken, result.user);
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Could not reset your password. Please request a new reset link.'));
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
          <h1 className="mt-4 text-xl font-bold tracking-tight">Choose a new password</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Enter a new password for your account.</p>
        </div>

        {!token ? (
          <div className="mt-6 space-y-4">
            <Alert tone="error">This page needs a reset link. Request a new one from the forgot password page.</Alert>
            <Button variant="secondary" fullWidth to="/forgot-password">
              Request a reset link
            </Button>
          </div>
        ) : (
          <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
            {formError && <Alert tone="error">{formError}</Alert>}
            <Input
              label="New password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              hint="Use uppercase, lowercase, and a number."
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              error={fieldErrors.newPassword}
            />
            <Input
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              placeholder="Repeat your new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={fieldErrors.confirmPassword}
            />
            <Button type="submit" fullWidth loading={submitting}>
              Reset password
            </Button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          <Link to="/login" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
            Back to log in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
