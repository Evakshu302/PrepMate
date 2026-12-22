import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Lock, Map, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getApiErrorMessage } from '../../api/auth';
import { roadmapsApi } from '../../api/roadmaps';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import Skeleton from '../../components/common/Skeleton';
import { clampPercentage } from '../../utils/dashboard';
import { formatRoadmapProgressLabel } from '../../utils/phase12';

function RoadmapsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading roadmaps">
      {Array.from({ length: 6 }).map((_, index) => (
        <Card key={index}>
          <CardContent className="space-y-3 py-5">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-2 w-full" />
            <Skeleton className="h-8 w-28" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function RoadmapsPage() {
  const { user } = useAuth();
  const [searchDraft, setSearchDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState('all');

  const [roadmaps, setRoadmaps] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(user?.role === 'admin');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const loadRoadmaps = useCallback(
    async (isRetry = false) => {
      if (isRetry) setRetrying(true);
      else setLoading(true);
      setError('');
      try {
        const result = await roadmapsApi.list({
          scope: scopeFilter === 'all' ? undefined : scopeFilter,
          search: searchQuery || undefined,
          limit: 50,
        });
        setRoadmaps(result?.items || []);
        setSummary(result?.summary || null);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Could not load preparation roadmaps.'));
      } finally {
        setLoading(false);
        setRetrying(false);
      }
    },
    [scopeFilter, searchQuery],
  );

  useEffect(() => {
    loadRoadmaps(false);
  }, [loadRoadmaps]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    setSearchQuery(searchDraft.trim());
  }

  function clearFilters() {
    setSearchDraft('');
    setSearchQuery('');
    setScopeFilter('all');
  }

  async function handleCreateSubmit(event) {
    event.preventDefault();
    setFormError('');
    if (!title.trim()) {
      setFormError('Roadmap title is required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        ...(user?.role === 'admin' ? { isPublic } : {}),
      };
      await roadmapsApi.create(payload);
      setTitle('');
      setDescription('');
      setCreateOpen(false);
      await loadRoadmaps(true);
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Could not create roadmap.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(roadmapId) {
    setActionError('');
    setDeletingId(roadmapId);
    try {
      await roadmapsApi.remove(roadmapId);
      await loadRoadmaps(true);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not delete roadmap.'));
    } finally {
      setDeletingId(null);
    }
  }

  const canManageRoadmap = (roadmap) =>
    Boolean(user && (user.role === 'admin' || (!roadmap.isPublic && roadmap.createdBy === user.id)));

  const hasFilters = Boolean(searchQuery || scopeFilter !== 'all');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Learning Roadmaps</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Follow structured placement tracks and mark milestones complete as you progress.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" to="/dashboard">
            Back to dashboard
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setFormError('');
              setIsPublic(user?.role === 'admin');
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New roadmap
          </Button>
        </div>
      </div>

      {summary && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="py-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Available tracks
              </p>
              <p className="mt-1 text-2xl font-bold">{summary.totalRoadmaps}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {summary.inProgressRoadmaps} in progress
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Completed tracks
              </p>
              <p className="mt-1 text-2xl font-bold">{summary.completedRoadmaps}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Required milestones finished
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Overall task completion
              </p>
              <p className="mt-1 text-2xl font-bold">{clampPercentage(summary.overallPercentage)}%</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {summary.completedTasks} of {summary.totalTasks} tasks done
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardContent className="py-4">
          <form onSubmit={handleSearchSubmit} className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-7">
              <Input
                placeholder="Search roadmaps by title or focus..."
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                aria-label="Search roadmaps"
              />
            </div>
            <div className="md:col-span-3">
              <Select
                value={scopeFilter}
                onChange={(event) => setScopeFilter(event.target.value)}
                aria-label="Filter roadmap scope"
              >
                <option value="all">All roadmaps</option>
                <option value="public">Public tracks</option>
                <option value="mine">My roadmaps</option>
              </Select>
            </div>
            <div className="flex gap-2 md:col-span-2">
              <Button type="submit" variant="secondary" className="w-full">
                <Search className="h-4 w-4" aria-hidden="true" />
                Search
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {actionError && <Alert tone="danger">{actionError}</Alert>}

      {loading ? (
        <RoadmapsSkeleton />
      ) : error ? (
        <ErrorState
          title="Failed to load roadmaps"
          description={error}
          onRetry={() => loadRoadmaps(true)}
          retrying={retrying}
        />
      ) : roadmaps.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <EmptyState
              icon={Map}
              title={hasFilters ? 'No matching roadmaps found' : 'No roadmaps available yet'}
              description={
                hasFilters
                  ? 'Try clearing your search or scope filters.'
                  : 'Create a personal preparation roadmap to organize topics, coding problems, and subjects.'
              }
              action={
                hasFilters ? (
                  <Button variant="secondary" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    Create roadmap
                  </Button>
                )
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roadmaps.map((roadmap) => {
            const pct = clampPercentage(roadmap.progress?.percentage);
            return (
              <Card key={roadmap.id} className="flex flex-col">
                <CardHeader className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={roadmap.isPublic ? 'primary' : 'gray'} size="sm">
                        {roadmap.isPublic ? (
                          'Public track'
                        ) : (
                          <>
                            <Lock className="h-3 w-3" aria-hidden="true" /> Personal
                          </>
                        )}
                      </Badge>
                      {roadmap.progress?.isCompleted && (
                        <Badge tone="success" size="sm">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Completed
                        </Badge>
                      )}
                    </div>
                    {canManageRoadmap(roadmap) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(roadmap.id)}
                        loading={deletingId === roadmap.id}
                        aria-label={`Delete ${roadmap.title}`}
                        className="h-7 px-2 text-slate-500 hover:text-danger-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                  <CardTitle className="text-base">
                    <Link
                      to={`/roadmaps/${roadmap.slug}`}
                      className="hover:text-brand-600 dark:hover:text-brand-400"
                    >
                      {roadmap.title}
                    </Link>
                  </CardTitle>
                  {roadmap.description && (
                    <CardDescription className="line-clamp-2">{roadmap.description}</CardDescription>
                  )}
                </CardHeader>

                <CardContent className="mt-auto space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>Progress</span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {formatRoadmapProgressLabel(roadmap.progress)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-brand-600 transition-all duration-300 dark:bg-brand-500"
                      style={{ width: `${pct}%` }}
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    />
                  </div>
                </CardContent>

                <CardFooter>
                  <Button size="sm" variant="secondary" to={`/roadmaps/${roadmap.slug}`} className="w-full">
                    Open roadmap <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => !submitting && setCreateOpen(false)}
        title="Create Preparation Roadmap"
        description={
          user?.role === 'admin'
            ? 'Publish a structured roadmap track for placement prep.'
            : 'Build a personal preparation track with tasks linked to topics, problems, and subjects.'
        }
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" form="create-roadmap-form" size="sm" loading={submitting}>
              Create roadmap
            </Button>
          </div>
        }
      >
        <form id="create-roadmap-form" onSubmit={handleCreateSubmit} className="space-y-4">
          {formError && <Alert tone="danger">{formError}</Alert>}
          <Input
            label="Title"
            placeholder="e.g. 4-Week DSA & Core CS Sprint"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
          />
          <Textarea
            label="Description"
            placeholder="Target companies, focus topics, or timeline..."
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
          />
          {user?.role === 'admin' && (
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(event) => setIsPublic(event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              Publish roadmap for all students
            </label>
          )}
        </form>
      </Modal>
    </div>
  );
}
