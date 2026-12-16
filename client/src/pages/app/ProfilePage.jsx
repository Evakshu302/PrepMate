import { useEffect, useState } from 'react';
import { ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { authApi, getApiErrorMessage } from '../../api/auth';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import { validateConfirmPassword, validateName, validatePassword } from '../../utils/validators';

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function ProfilePage() {
  const { user, setUser, applySession } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [nameError, setNameError] = useState('');
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwFieldErrors, setPwFieldErrors] = useState({});
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
  }, [user?.name]);

  async function handleProfileSubmit(event) {
    event.preventDefault();
    const err = validateName(name);
    setNameError(err);
    if (err) return;

    setProfileError('');
    setProfileSuccess('');
    setSavingProfile(true);
    try {
      const result = await authApi.updateProfile({ name: name.trim() });
      if (result?.user) setUser(result.user);
      setProfileSuccess(result?.message || 'Profile updated successfully.');
    } catch (error) {
      setProfileError(getApiErrorMessage(error, 'Could not update your profile.'));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    const errors = {};
    if (!currentPassword) errors.currentPassword = 'Current password is required';
    const pwErr = validatePassword(newPassword);
    if (pwErr) errors.newPassword = pwErr;
    const confirmErr = validateConfirmPassword(newPassword, confirmPassword, 'Please confirm your new password');
    if (confirmErr) errors.confirmPassword = confirmErr;
    setPwFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setPwError('');
    setPwSuccess('');
    setSavingPassword(true);
    try {
      const result = await authApi.changePassword({ currentPassword, newPassword });
      if (result?.accessToken) applySession(result.accessToken, result.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSuccess(result?.message || 'Password updated. Other sessions have been signed out.');
    } catch (error) {
      setPwError(getApiErrorMessage(error, 'Could not update your password.'));
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Your Profile</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Manage your account details and keep your password secure.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-600/15 dark:text-brand-100">
                <User className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <CardTitle>{user?.name || 'Account'}</CardTitle>
                <CardDescription>{user?.email}</CardDescription>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge tone="primary" size="sm">
                {user?.role === 'admin' ? 'Admin' : 'Student'}
              </Badge>
              <Badge tone={user?.isEmailVerified ? 'success' : 'gray'} size="sm">
                {user?.isEmailVerified ? 'Email verified' : 'Email unverified'}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-slate-500 dark:text-slate-400">Member since</p>
            <p className="mt-0.5 font-medium">{formatDate(user?.createdAt)}</p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">Last login</p>
            <p className="mt-0.5 font-medium">{formatDate(user?.lastLoginAt)}</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile details</CardTitle>
            <CardDescription>Update how your name appears across PrepMate.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleProfileSubmit} noValidate>
              {profileError && <Alert tone="error">{profileError}</Alert>}
              {profileSuccess && <Alert tone="success">{profileSuccess}</Alert>}
              <Input
                label="Full name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                error={nameError}
              />
              <Input label="Email" type="email" value={user?.email || ''} disabled hint="Email address cannot be changed." />
              <Button type="submit" loading={savingProfile}>
                Save changes
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-brand-600 dark:text-brand-400" aria-hidden="true" />
              <CardTitle>Change password</CardTitle>
            </div>
            <CardDescription>Updating your password signs out all other active devices.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handlePasswordSubmit} noValidate>
              {pwError && <Alert tone="error">{pwError}</Alert>}
              {pwSuccess && <Alert tone="success">{pwSuccess}</Alert>}
              <Input
                label="Current password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                error={pwFieldErrors.currentPassword}
              />
              <Input
                label="New password"
                type="password"
                autoComplete="new-password"
                hint="At least 8 characters with uppercase, lowercase, and a number."
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                error={pwFieldErrors.newPassword}
              />
              <Input
                label="Confirm new password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                error={pwFieldErrors.confirmPassword}
              />
              <Button type="submit" loading={savingPassword}>
                Update password
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
