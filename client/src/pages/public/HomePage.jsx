import { Link } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Bookmark,
  Building2,
  Code2,
  Map,
  MessagesSquare,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';

const features = [
  {
    icon: Code2,
    title: 'DSA Practice',
    description: 'Topic-wise problems with an online editor and instant verdicts.',
    to: '/dsa',
    status: 'Coming soon',
  },
  {
    icon: BookOpen,
    title: 'Core CS Preparation',
    description: 'OS, DBMS, Networks and more — with MCQs and explanations.',
    to: '/subjects',
    status: 'Coming soon',
  },
  {
    icon: Building2,
    title: 'Company Preparation',
    description: 'Company-specific questions and real interview experiences.',
    to: '/companies',
    status: 'Coming soon',
  },
  {
    icon: Map,
    title: 'Preparation Roadmaps',
    description: 'Step-by-step paths from basics to interview-ready.',
    to: '/roadmaps',
    status: 'Coming soon',
  },
  {
    icon: BarChart3,
    title: 'Progress Analytics',
    description: 'Track solved counts, streaks, and topic-wise strength.',
    to: '/progress',
    status: 'Coming soon',
  },
  {
    icon: MessagesSquare,
    title: 'Mock Interviews',
    description: 'Schedule practice interviews and review structured feedback.',
    to: '/mock-interviews',
    status: 'Coming soon',
  },
];

export default function HomePage() {
  const { isAuthenticated } = useAuth();
  const primaryCta = isAuthenticated
    ? { to: '/dashboard', label: 'Open your dashboard' }
    : { to: '/register', label: 'Start preparing — it is free' };

  return (
    <div>
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-16 text-center sm:px-6 sm:pt-24">
        <Badge tone="primary">Interview & placement preparation</Badge>
        <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl">
          Solve. Practice. <span className="text-brand-600 dark:text-brand-400">Get placed.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-500 dark:text-slate-400">
          PrepMate brings DSA practice with a real code editor, core CS revision, company-specific prep, and progress
          tracking into one focused workspace for students and fresh graduates.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button size="lg" to={primaryCta.to}>
            {primaryCta.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          {import.meta.env.DEV && (
            <Button size="lg" variant="secondary" to="/ui-preview">
              View design system
            </Button>
          )}
        </div>
        <p className="mt-4 inline-flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
          <Bookmark className="h-4 w-4" aria-hidden="true" />
          Free account includes progress tracking, bookmarks, and roadmaps as modules roll out.
        </p>
      </section>

      <section id="features" className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/50">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight">Everything you need to prepare</h2>
            <p className="mx-auto mt-3 max-w-xl text-slate-500 dark:text-slate-400">
              Each module below gets its own route in the app shell. Log in to explore its preview page.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, description, to, status }) => (
              <Link key={to} to={to} className="group">
                <Card className="h-full transition-shadow group-hover:shadow-popover">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-600/15 dark:text-brand-100">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <Badge tone="gray" size="sm">{status}</Badge>
                    </div>
                    <CardTitle className="mt-3">{title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription>{description}</CardDescription>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
