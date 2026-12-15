import { useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Code2,
  GraduationCap,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Textarea from '../components/ui/Textarea';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';
import Alert from '../components/ui/Alert';
import Modal from '../components/ui/Modal';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../components/ui/Card';
import Spinner from '../components/common/Spinner';
import Skeleton from '../components/common/Skeleton';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';

const colorSwatches = [
  { name: 'Brand primary', token: 'brand-600', hex: '#4F46E5' },
  { name: 'Brand dark hover', token: 'brand-700', hex: '#4338CA' },
  { name: 'Success', token: 'success-600', hex: '#059669' },
  { name: 'Warning', token: 'warning-600', hex: '#D97706' },
  { name: 'Danger', token: 'danger-600', hex: '#DC2626' },
  { name: 'Surface (light)', token: 'white / slate-50', hex: '#FFFFFF' },
  { name: 'Surface (dark)', token: 'slate-900 / 950', hex: '#0F172A' },
];

function Section({ title, description, children }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export default function UiPreview() {
  const { theme, toggleTheme } = useTheme();
  const [modalOpen, setModalOpen] = useState(false);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [alertVisible, setAlertVisible] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [retryDone, setRetryDone] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [form, setForm] = useState({ name: '', email: '', topic: '', notes: '' });
  const [errors, setErrors] = useState({});
  const [formSubmitted, setFormSubmitted] = useState(false);

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Name is required.';
    if (!form.email.trim()) nextErrors.email = 'Email is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) nextErrors.email = 'Enter a valid email address.';
    if (!form.topic) nextErrors.topic = 'Please choose a topic.';

    setErrors(nextErrors);
    setFormSubmitted(Object.keys(nextErrors).length === 0);
  };

  const handleLoadingDemo = () => {
    setButtonLoading(true);
    window.setTimeout(() => setButtonLoading(false), 1500);
  };

  const handleRetry = () => {
    setRetrying(true);
    window.setTimeout(() => {
      setRetrying(false);
      setRetryDone(true);
    }, 1000);
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-bold leading-tight">PrepMate</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Phase 2 · UI design system preview</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">UI Design System</h1>
          <p className="mt-2 max-w-2xl text-slate-500 dark:text-slate-400">
            Temporary preview page for Phase 2. Every component here is a reusable building block for the pages in later
            phases. Try the theme toggle, submit the empty form to see validation, and open the modal.
          </p>
        </div>

        <Section title="Colors" description="Brand palette (indigo) plus semantic colors used across the app.">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {colorSwatches.map((swatch) => (
              <div key={swatch.token} className="overflow-hidden rounded-lg ring-1 ring-slate-200 dark:ring-slate-800">
                <div className="h-14" style={{ backgroundColor: swatch.hex }} />
                <div className="bg-white px-3 py-2 dark:bg-slate-900">
                  <p className="text-sm font-medium">{swatch.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {swatch.token} · {swatch.hex}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Typography" description="Inter font. Headings are tight and bold; body text is 14–16px.">
          <div className="space-y-3">
            <p className="text-3xl font-extrabold tracking-tight">Display heading — Solve. Practice. Get placed.</p>
            <p className="text-xl font-semibold">Section heading</p>
            <p className="text-base">Body text (base) — used for descriptions and most content.</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">Small text — used for hints, captions, and metadata.</p>
          </div>
        </Section>

        <div className="grid gap-6 lg:grid-cols-2">
          <Section title="Buttons" description="Variants, sizes, and a loading state demo.">
            <div className="flex flex-wrap items-center gap-3">
              <Button>Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger">Danger</Button>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
              <Button disabled>Disabled</Button>
              <Button loading={buttonLoading} onClick={handleLoadingDemo}>
                {buttonLoading ? 'Saving…' : 'Show loading'}
              </Button>
            </div>
          </Section>

          <Section title="Badges" description="Status pills, including DSA difficulty tones.">
            <div className="flex flex-wrap gap-2">
              <Badge>Default</Badge>
              <Badge tone="primary">Company</Badge>
              <Badge tone="success">Solved</Badge>
              <Badge tone="warning">In progress</Badge>
              <Badge tone="danger">Failed</Badge>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge tone="easy" size="sm">Easy</Badge>
              <Badge tone="medium" size="sm">Medium</Badge>
              <Badge tone="hard" size="sm">Hard</Badge>
            </div>
            <div className="mt-5">
              <p className="mb-2 text-sm font-medium">Card example</p>
              <Card>
                <CardContent className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold">Two Sum</p>
                    <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Arrays · Hashing</p>
                  </div>
                  <Badge tone="easy">Easy</Badge>
                </CardContent>
                <CardFooter className="flex gap-2">
                  <Button size="sm" to="/dsa/two-sum">
                    <Code2 className="h-4 w-4" aria-hidden="true" /> Solve now
                  </Button>
                  <Button size="sm" variant="secondary" to="/bookmarks">
                    <Bookmark className="h-4 w-4" aria-hidden="true" /> Bookmark
                  </Button>
                </CardFooter>
              </Card>
            </div>
          </Section>
        </div>

        <Section title="Forms" description="Labels, hints, and inline errors. Submit the empty form to see validation.">
          <form onSubmit={handleFormSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
            <Input
              name="name"
              label="Full name"
              placeholder="e.g. Aarav Sharma"
              value={form.name}
              onChange={handleFormChange}
              error={errors.name}
              autoComplete="name"
            />
            <Input
              name="email"
              type="email"
              label="Email"
              placeholder="you@example.com"
              value={form.email}
              onChange={handleFormChange}
              error={errors.email}
              autoComplete="email"
            />
            <Select
              name="topic"
              label="Preparation topic"
              value={form.topic}
              onChange={handleFormChange}
              error={errors.topic}
              hint="You can change this later in your profile."
            >
              <option value="">Choose a topic…</option>
              <option value="dsa">Data Structures & Algorithms</option>
              <option value="os">Operating Systems</option>
              <option value="dbms">DBMS</option>
              <option value="networks">Computer Networks</option>
            </Select>
            <Input
              label="Search questions"
              placeholder="Search by title or tag…"
              hint="Search supports titles and tags."
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
            <div className="sm:col-span-2">
              <Textarea
                name="notes"
                label="Study notes"
                placeholder="What did you learn today?"
                value={form.notes}
                onChange={handleFormChange}
                hint="Notes are private and only visible to you."
              />
            </div>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <Button type="submit">Submit form</Button>
              {formSubmitted && (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Form validated successfully
                </span>
              )}
            </div>
          </form>
        </Section>

        <div className="grid gap-6 lg:grid-cols-2">
          <Section title="Alerts & modal" description="Dismissible alerts and an accessible dialog (Esc or backdrop closes it).">
            <div className="space-y-3">
              <Alert tone="success" title="Well done" onClose={() => setAlertVisible(false)}>
                {alertVisible ? 'You solved 3 questions today. Keep the streak going.' : ''}
              </Alert>
              {!alertVisible && (
                <Button size="sm" variant="secondary" onClick={() => setAlertVisible(true)}>
                  Show alert again
                </Button>
              )}
              <Alert tone="warning">Your weekly goal is 2 questions away from completion.</Alert>
              <Alert tone="error">Could not load questions. Please try again.</Alert>
              <Alert tone="info">New roadmap available: DSA for Placements.</Alert>
            </div>
            <div className="mt-5">
              <Button onClick={() => setModalOpen(true)}>Open modal</Button>
            </div>
          </Section>

          <Section title="Loading states" description="Spinner, skeleton placeholders, and button loading (see Buttons).">
            <div className="flex items-center gap-6">
              <Spinner size="sm" />
              <Spinner size="md" />
              <Spinner size="lg" />
            </div>
            <div className="mt-5 space-y-2" aria-label="Example skeleton loading card">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </Section>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Section title="Empty state" description="Shown when a list has no results.">
            <EmptyState
              icon={Search}
              title="No questions found"
              description="Try a different search term or clear your filters."
              action={
                <Button variant="secondary" size="sm" onClick={() => setSearchQuery('')}>
                  Clear filters
                </Button>
              }
            />
          </Section>

          <Section title="Error state" description="Shown when loading fails, with a working retry.">
            {retryDone ? (
              <div className="flex h-full flex-col justify-center py-8">
                <Alert tone="success" title="Retry succeeded">
                  This is where fresh data would appear after a successful retry.
                </Alert>
              </div>
            ) : (
              <ErrorState
                description="We could not load this content. Check your connection and try again."
                onRetry={handleRetry}
                retrying={retrying}
              />
            )}
          </Section>
        </div>

        <p className="pb-4 text-center text-sm text-slate-400 dark:text-slate-500">
          PrepMate · Phase 2 design system · Theme: {theme} (toggle in the header — your choice is saved)
        </p>
      </main>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Example modal"
        description="This dialog is part of the design system preview."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setModalOpen(false)}>Confirm</Button>
          </>
        }
      >
        Modals are used for focused confirmations and short forms. Press <kbd className="rounded bg-slate-100 px-1 dark:bg-slate-800">Esc</kbd> or
        click the backdrop to close.
      </Modal>
    </div>
  );
}
