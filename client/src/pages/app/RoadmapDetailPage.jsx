import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  ExternalLink,
  ListChecks,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getApiErrorMessage } from '../../api/auth';
import { mcqsApi } from '../../api/mcqs';
import { questionsApi } from '../../api/questions';
import { roadmapsApi } from '../../api/roadmaps';
import { subjectsApi } from '../../api/subjects';
import { topicsApi } from '../../api/topics';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import Skeleton from '../../components/common/Skeleton';
import { clampPercentage, formatShortDate } from '../../utils/dashboard';
import { formatRoadmapProgressLabel, TASK_TYPE_LABELS, TASK_TYPE_TONES } from '../../utils/phase12';

function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading roadmap detail">
      <Skeleton className="h-6 w-36" />
      <Card>
        <CardContent className="space-y-3 py-6">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-96" />
          <Skeleton className="h-2.5 w-full" />
        </CardContent>
      </Card>
      {Array.from({ length: 4 }).map((_, idx) => (
        <Card key={idx}>
          <CardContent className="flex items-center justify-between py-4">
            <Skeleton className="h-5 w-60" />
            <Skeleton className="h-8 w-20" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function RoadmapDetailPage() {
  const { slug } = useParams();
  const { user } = useAuth();

  const [roadmap, setRoadmap] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [togglingId, setTogglingId] = useState(null);
  const [removingTaskId, setRemovingTaskId] = useState(null);

  const [addOpen, setAddOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskType, setTaskType] = useState('topic');
  const [taskItemId, setTaskItemId] = useState('');
  const [isRequired, setIsRequired] = useState(true);
  const [catalogByType, setCatalogByType] = useState({ topic: [], question: [], subject: [], mcq: [] });
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [addingTask, setAddingTask] = useState(false);
  const [taskFormError, setTaskFormError] = useState('');

  const loadRoadmap = useCallback(
    async (isRetry = false) => {
      if (isRetry) setRetrying(true);
      else setLoading(true);
      setError('');
      try {
        const result = await roadmapsApi.getBySlug(slug);
        setRoadmap(result?.roadmap || null);
        setTasks(result?.tasks || []);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Could not load roadmap details.'));
      } finally {
        setLoading(false);
        setRetrying(false);
      }
    },
    [slug],
  );

  useEffect(() => {
    loadRoadmap(false);
  }, [loadRoadmap]);

  async function openAddTaskModal() {
    setTaskFormError('');
    setAddOpen(true);
    if (
      catalogByType.topic.length === 0 &&
      catalogByType.question.length === 0 &&
      catalogByType.subject.length === 0 &&
      catalogByType.mcq.length === 0
    ) {
      setCatalogLoading(true);
      try {
        const [topicsRes, questionsRes, subjectsRes, mcqsRes] = await Promise.all([
          topicsApi.list({ limit: 100 }),
          questionsApi.list({ limit: 100 }),
          subjectsApi.list({ limit: 100 }),
          mcqsApi.list({ limit: 100 }),
        ]);
        const nextCatalog = {
          topic: (topicsRes?.items || []).map((t) => ({ id: t.id, label: t.name })),
          question: (questionsRes?.items || []).map((q) => ({ id: q.id, label: `${q.title} (${q.difficulty})` })),
          subject: (subjectsRes?.items || []).map((s) => ({ id: s.id, label: s.name })),
          mcq: (mcqsRes?.items || []).map((m) => ({
            id: m.id,
            label: m.question.length > 70 ? `${m.question.slice(0, 70)}...` : m.question,
          })),
        };
        setCatalogByType(nextCatalog);
        const firstForType = nextCatalog[taskType]?.[0]?.id || '';
        setTaskItemId(firstForType);
      } catch (err) {
        setTaskFormError(getApiErrorMessage(err, 'Could not load topics, problems, subjects, and MCQs.'));
      } finally {
        setCatalogLoading(false);
      }
    } else {
      setTaskItemId(catalogByType[taskType]?.[0]?.id || '');
    }
  }

  function handleTypeChange(nextType) {
    setTaskType(nextType);
    setTaskItemId(catalogByType[nextType]?.[0]?.id || '');
  }

  async function handleAddTask(event) {
    event.preventDefault();
    if (!roadmap) return;
    setTaskFormError('');
    if (!taskTitle.trim()) {
      setTaskFormError('Task title is required.');
      return;
    }
    if (!taskItemId) {
      setTaskFormError(`Select a target ${TASK_TYPE_LABELS[taskType] || taskType} from the catalog first.`);
      return;
    }

    setAddingTask(true);
    try {
      await roadmapsApi.addTask(roadmap.id, {
        title: taskTitle.trim(),
        type: taskType,
        itemId: taskItemId,
        isRequired,
      });
      setTaskTitle('');
      setAddOpen(false);
      await loadRoadmap(true);
    } catch (err) {
      setTaskFormError(getApiErrorMessage(err, 'Could not add task to roadmap.'));
    } finally {
      setAddingTask(false);
    }
  }

  async function handleToggleTask(task) {
    setActionError('');
    setTogglingId(task.id);
    try {
      const result = await roadmapsApi.toggleTask(roadmap.slug, task.id, !task.isCompleted);
      setTasks((prev) =>
        prev.map((item) =>
          item.id === task.id
            ? {
                ...item,
                isCompleted: result.isCompleted,
                completedAt: result.completedAt,
              }
            : item,
        ),
      );
      setRoadmap((prev) => (prev ? { ...prev, progress: result.progress } : prev));
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not update task status.'));
    } finally {
      setTogglingId(null);
    }
  }

  async function handleRemoveTask(taskId) {
    if (!roadmap) return;
    setActionError('');
    setRemovingTaskId(taskId);
    try {
      await roadmapsApi.removeTask(roadmap.id, taskId);
      await loadRoadmap(true);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not delete task.'));
    } finally {
      setRemovingTaskId(null);
    }
  }

  if (loading) return <DetailSkeleton />;

  if (error || !roadmap) {
    return (
      <div className="space-y-4">
        <Link
          to="/roadmaps"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to roadmaps
        </Link>
        <ErrorState
          title="Could not open roadmap"
          description={error || 'Roadmap not found.'}
          onRetry={() => loadRoadmap(true)}
          retrying={retrying}
        />
      </div>
    );
  }

  const canManage = Boolean(user && (user.role === 'admin' || (!roadmap.isPublic && roadmap.createdBy === user.id)));
  const pct = clampPercentage(roadmap.progress?.percentage);
  const currentOptions = catalogByType[taskType] || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/roadmaps"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All roadmaps
        </Link>
        {canManage && (
          <Button size="sm" onClick={openAddTaskModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add task
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={roadmap.isPublic ? 'primary' : 'gray'} size="sm">
              {roadmap.isPublic ? (
                'Public track'
              ) : (
                <>
                  <Lock className="h-3 w-3" aria-hidden="true" /> Personal track
                </>
              )}
            </Badge>
            {roadmap.progress?.isCompleted && (
              <Badge tone="success" size="sm">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Completed
              </Badge>
            )}
          </div>
          <CardTitle className="text-xl">{roadmap.title}</CardTitle>
          {roadmap.description && <CardDescription>{roadmap.description}</CardDescription>}
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium">{formatRoadmapProgressLabel(roadmap.progress)}</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {roadmap.progress?.completedRequiredTasks ?? 0} of {roadmap.progress?.requiredTasks ?? 0} required tasks
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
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
      </Card>

      {actionError && <Alert tone="danger">{actionError}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Checklist tasks</CardTitle>
          <CardDescription>Toggle each milestone as you complete the linked material.</CardDescription>
        </CardHeader>
        <CardContent>
          {tasks.length === 0 ? (
            <EmptyState
              icon={ListChecks}
              title="No tasks in this roadmap yet"
              description={
                canManage
                  ? 'Add topics, coding problems, subjects, or MCQs to build this preparation track.'
                  : 'Tasks for this track have not been published yet.'
              }
              action={
                canManage ? (
                  <Button size="sm" onClick={openAddTaskModal}>
                    Add first task
                  </Button>
                ) : null
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <button
                      type="button"
                      onClick={() => handleToggleTask(task)}
                      disabled={togglingId === task.id}
                      aria-label={task.isCompleted ? `Mark ${task.title} incomplete` : `Mark ${task.title} complete`}
                      className="mt-0.5 shrink-0 text-slate-400 transition-colors hover:text-brand-600 disabled:opacity-50 dark:hover:text-brand-400"
                    >
                      {task.isCompleted ? (
                        <CheckCircle2 className="h-5 w-5 text-success-600 dark:text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Circle className="h-5 w-5" aria-hidden="true" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-medium ${
                            task.isCompleted
                              ? 'text-slate-500 line-through dark:text-slate-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </span>
                        <Badge tone={TASK_TYPE_TONES[task.type] || 'gray'} size="sm">
                          {TASK_TYPE_LABELS[task.type] || task.type}
                        </Badge>
                        {!task.isRequired && (
                          <Badge tone="gray" size="sm">
                            Optional
                          </Badge>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                        {task.item?.title && <span>Resource: {task.item.title}</span>}
                        {task.completedAt && <span>Completed {formatShortDate(task.completedAt)}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {task.item?.link && (
                      <Button size="sm" variant="secondary" to={task.item.link}>
                        Practice <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    )}
                    {canManage && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleRemoveTask(task.id)}
                        loading={removingTaskId === task.id}
                        aria-label={`Remove ${task.title}`}
                        className="px-2 text-slate-500 hover:text-danger-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Modal
        open={addOpen}
        onClose={() => !addingTask && setAddOpen(false)}
        title="Add Roadmap Task"
        description="Link this milestone to a real Topic, Question, Subject, or MCQ in PrepMate."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setAddOpen(false)} disabled={addingTask}>
              Cancel
            </Button>
            <Button type="submit" form="add-task-form" size="sm" loading={addingTask}>
              Add task
            </Button>
          </div>
        }
      >
        <form id="add-task-form" onSubmit={handleAddTask} className="space-y-4">
          {taskFormError && <Alert tone="danger">{taskFormError}</Alert>}
          <Input
            label="Task title"
            placeholder="e.g. Solve Two Pointers fundamentals"
            value={taskTitle}
            onChange={(event) => setTaskTitle(event.target.value)}
            required
          />
          <Select
            label="Resource type"
            value={taskType}
            onChange={(event) => handleTypeChange(event.target.value)}
          >
            <option value="topic">DSA Topic</option>
            <option value="question">Coding Problem</option>
            <option value="subject">Core CS Subject</option>
            <option value="mcq">MCQ Practice</option>
          </Select>

          {catalogLoading ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">Loading available resources...</p>
          ) : currentOptions.length === 0 ? (
            <Alert tone="warning">
              No active {TASK_TYPE_LABELS[taskType] || taskType} entries exist in the database yet. Choose another type or seed content first.
            </Alert>
          ) : (
            <Select
              label={`Linked ${TASK_TYPE_LABELS[taskType] || taskType}`}
              value={taskItemId}
              onChange={(event) => setTaskItemId(event.target.value)}
            >
              {currentOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </Select>
          )}

          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={isRequired}
              onChange={(event) => setIsRequired(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Required for roadmap completion
          </label>
        </form>
      </Modal>
    </div>
  );
}
