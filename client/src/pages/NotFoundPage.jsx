import { Compass } from 'lucide-react';
import Button from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md">
        <CardContent className="px-6 py-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-600/15 dark:text-brand-100">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm font-semibold text-brand-600 dark:text-brand-400">404</p>
          <h1 className="mt-1 text-xl font-bold tracking-tight">Page not found</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            The page you are looking for does not exist or may have moved.
          </p>
          <div className="mt-6">
            <Button to="/">Go to home</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
