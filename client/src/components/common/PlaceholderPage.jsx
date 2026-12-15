import { Wrench } from 'lucide-react';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import { Card, CardContent } from '../ui/Card';

export default function PlaceholderPage({
  icon: Icon = Wrench,
  title,
  description,
  phaseLabel,
  backTo = '/dashboard',
  backLabel = 'Go to dashboard',
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center px-4 py-14 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-600/15 dark:text-brand-100">
          <Icon className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 max-w-md text-slate-500 dark:text-slate-400">{description}</p>
        {phaseLabel && (
          <div className="mt-4">
            <Badge tone="primary">{phaseLabel}</Badge>
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button to={backTo}>{backLabel}</Button>
          <Button variant="secondary" to="/">
            Back to home
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
