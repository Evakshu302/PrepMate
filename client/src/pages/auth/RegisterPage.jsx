import { Link } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';

export default function RegisterPage() {
  return (
    <Card>
      <CardContent className="px-6 py-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-600/15 dark:text-brand-100">
          <UserPlus className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-xl font-bold tracking-tight">Create your account</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Registration with secure password hashing arrives in Phase 4. This route and layout are already in place from
          Phase 3.
        </p>
        <div className="mt-4">
          <Badge tone="primary">Arrives in Phase 4</Badge>
        </div>
        <div className="mt-6 space-y-2">
          <Button variant="secondary" fullWidth to="/">
            Back to home
          </Button>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-brand-600 hover:underline dark:text-brand-500">
              Log in
            </Link>
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
