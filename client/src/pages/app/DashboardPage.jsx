import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Code2,
  Flame,
  Layers,
  Map,
  MessagesSquare,
  Sparkles,
  Star,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { dashboardApi } from '../../api/dashboard';
import { getApiErrorMessage } from '../../api/auth';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import Skeleton from '../../components/common/Skeleton';
import { clampPercentage, formatShortDate, getActivityDisplay } from '../../utils/dashboard';
import {
  formatRatingDisplay,
  formatRoadmapProgressLabel,
  getActivityLink,
  INTERVIEW_STATUS_LABELS,
  INTERVIEW_STATUS_TONES,
  INTERVIEW_TYPE_LABELS,
} from '../../utils/phase12';

function ProgressBar({ value, tone = 'brand' }) {
  const pct = clampPercentage(value);
  const fillClass =
    tone === 'easy'
      ? 'bg-success-600 dark:bg-emerald-500'
      : tone === 'medium'
        ? 'bg-warning-600 dark:bg-amber-500'
        : tone === 'hard'
          ? 'bg-danger-600 dark:bg-red-500'
          : 'bg-brand-600 dark:bg-brand-500';

  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
      <div
        className={`h-full rounded-full transition-all duration-300 ${fillClass}`}
        style={{ width: `${pct}%` }}
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading dashboard">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-28" />
          <Skeleton className="h-10 w-28" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Card key={idx}>
            <CardContent className="space-y-3 py-5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-4 py-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-2 w-full" />
            <Skeleton className="h-16 w-full" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-4 py-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async (isRetry = false) => {
    if (isRetry) setRetrying(true);
    else setLoading(true);
    setError('');
    try {
      const result = await dashboardApi.getDashboard();
      setData(result);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load your dashboard data.'));
    } finally {
      setLoading(false);
      setRetrying(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  if (loading) return <DashboardSkeleton />;

  if (error) {
    return (
      <Card>
        <CardContent>
          <ErrorState
            title="Could not load dashboard"
            description={error}
            onRetry={() => loadDashboard(true)}
            retrying={retrying}
          />
        </CardContent>
      </Card>
    );
  }

  const stats = data?.stats ?? {};
  const progress = data?.progress ?? { overall: {}, topics: [] };
  const recentActivities = data?.recentActivities ?? [];
  const recommendedQuestions = data?.recommendations?.questions ?? [];
  const recommendedTopics = data?.recommendations?.topics ?? [];
  const roadmapOverview = data?.roadmaps ?? {
    totalRoadmaps: 0,
    completedRoadmaps: 0,
    inProgressRoadmaps: 0,
    totalTasks: 0,
    completedTasks: 0,
    overallPercentage: 0,
    items: [],
  };
  const mockOverview = data?.mockInterviews ?? {
    totalInterviews: 0,
    scheduledCount: 0,
    completedCount: 0,
    averageRating: null,
    recent: [],
  };

  const difficultyRows = [
    { key: 'easy', label: 'Easy', ...(stats.difficultyBreakdown?.easy ?? { solved: 0, total: 0 }) },
    { key: 'medium', label: 'Medium', ...(stats.difficultyBreakdown?.medium ?? { solved: 0, total: 0 }) },
    { key: 'hard', label: 'Hard', ...(stats.difficultyBreakdown?.hard ?? { solved: 0, total: 0 }) },
  ];

  const statCards = [
    {
      label: 'Questions solved',
      value: `${stats.solvedCount ?? 0}`,
      helper:
        (stats.totalQuestions ?? 0) > 0
          ? `of ${stats.totalQuestions} active (${stats.completionRate ?? 0}%)`
          : 'No active questions yet',
      icon: CheckCircle2,
      iconBg: 'bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-emerald-300',
    },
    {
      label: 'Current streak',
      value: `${stats.currentStreak ?? 0} ${stats.currentStreak === 1 ? 'day' : 'days'}`,
      helper: `Best streak: ${stats.longestStreak ?? 0} ${stats.longestStreak === 1 ? 'day' : 'days'}`,
      icon: Flame,
      iconBg: 'bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-amber-300',
    },
    {
      label: 'In progress',
      value: `${stats.attemptedCount ?? 0}`,
      helper: `${stats.submissionsCount ?? 0} total submissions`,
      icon: Clock,
      iconBg: 'bg-brand-50 text-brand-600 dark:bg-brand-600/15 dark:text-brand-100',
    },
    {
      label: 'Bookmarks',
      value: `${stats.bookmarksCount ?? 0}`,
      helper: 'Saved problems & topics',
      icon: Bookmark,
      iconBg: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
      to: '/bookmarks',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Welcome back{user?.name ? `, ${user.name}` : ''}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track your problem-solving progress, active streak, and recommended practice.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" to="/roadmaps">
            Roadmaps
          </Button>
          <Button variant="secondary" size="sm" to="/mock-interviews">
            Mock Interviews
          </Button>
          <Button size="sm" to="/dsa">
            Practice DSA <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map(({ label, value, helper, icon: Icon, iconBg, to }) => (
          <Card key={label}>
            <CardContent className="flex items-start justify-between gap-3 py-5">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
                <p className="mt-1 text-2xl font-bold tracking-tight">{value}</p>
                {to ? (
                  <Link to={to} className="mt-1 inline-block text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">
                    {helper}
                  </Link>
                ) : (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{helper}</p>
                )}
              </div>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconBg}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Learning progress</CardTitle>
                <CardDescription>Overall completion and difficulty breakdown</CardDescription>
              </div>
              <Badge tone="primary" size="sm">
                {progress.overall?.percentage ?? 0}% complete
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="font-medium">Overall DSA completion</span>
                <span className="text-slate-500 dark:text-slate-400">
                  {progress.overall?.solved ?? 0} / {progress.overall?.total ?? 0}
                </span>
              </div>
              <ProgressBar value={progress.overall?.percentage ?? 0} />
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              {difficultyRows.map((row) => {
                const pct = row.total > 0 ? Math.round((row.solved / row.total) * 100) : 0;
                return (
                  <div key={row.key}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <Badge tone={row.key} size="sm">
                        {row.label}
                      </Badge>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {row.solved} / {row.total} solved
                      </span>
                    </div>
                    <ProgressBar value={pct} tone={row.key} />
                  </div>
                );
              })}
            </div>

            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <p className="mb-3 text-sm font-semibold">Progress by topic</p>
              {progress.topics.length === 0 ? (
                <EmptyState
                  icon={Layers}
                  title="No topics available yet"
                  description="Topic-level progress will appear here once DSA topics are added."
                />
              ) : (
                <div className="space-y-3">
                  {progress.topics.slice(0, 5).map((topic) => (
                    <div key={topic.id}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="font-medium">{topic.name}</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {topic.solvedCount} / {topic.totalQuestions} ({topic.percentage}%)
                        </span>
                      </div>
                      <ProgressBar value={topic.percentage} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Recent activity</CardTitle>
                <CardDescription>Your latest solved questions and milestones</CardDescription>
              </div>
              <Activity className="h-5 w-5 text-slate-400" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent>
            {recentActivities.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No activity yet"
                description="Start solving DSA questions or bookmarking items to see your recent activity here."
                action={
                  <Button variant="secondary" size="sm" to="/dsa">
                    Explore DSA
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentActivities.map((item) => {
                  const display = getActivityDisplay(item);
                  return (
                    <li key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={display.tone} size="sm">
                            {display.label}
                          </Badge>
                          {(() => {
                            const activityLink = getActivityLink(item);
                            if (activityLink) {
                              return (
                                <Link
                                  to={activityLink}
                                  className="truncate text-sm font-medium text-slate-900 hover:text-brand-600 dark:text-slate-100 dark:hover:text-brand-400"
                                >
                                  {item.title || item.slug || display.label}
                                </Link>
                              );
                            }
                            return item.title ? (
                              <span className="truncate text-sm font-medium">{item.title}</span>
                            ) : null;
                          })()}
                        </div>
                      </div>
                      <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                        {formatShortDate(item.createdAt)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Recommended questions</CardTitle>
                <CardDescription>Next unsolved problems tailored to your progress</CardDescription>
              </div>
              <Sparkles className="h-5 w-5 text-brand-600 dark:text-brand-400" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent>
            {recommendedQuestions.length === 0 ? (
              <EmptyState
                icon={Code2}
                title="No recommended questions yet"
                description="Unsolved practice problems will appear here once questions are published."
              />
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {recommendedQuestions.map((question) => (
                  <li key={question.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/dsa/${question.slug}`}
                          className="truncate text-sm font-semibold hover:text-brand-600 dark:hover:text-brand-400"
                        >
                          {question.title}
                        </Link>
                        {question.isAttempted && (
                          <Badge tone="warning" size="sm">
                            Attempted
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {question.topic?.name || 'General'}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge tone={question.difficulty} size="sm">
                        {question.difficulty}
                      </Badge>
                      <Button size="sm" variant="secondary" to={`/dsa/${question.slug}`}>
                        Open
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Recommended topics</CardTitle>
                <CardDescription>Topics with remaining problems to complete</CardDescription>
              </div>
              <Layers className="h-5 w-5 text-slate-400" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent>
            {recommendedTopics.length === 0 ? (
              <EmptyState
                icon={Layers}
                title="No recommended topics yet"
                description="Topics will show up here as soon as practice content is available."
              />
            ) : (
              <div className="space-y-4">
                {recommendedTopics.map((topic) => (
                  <div key={topic.id} className="rounded-lg border border-slate-100 p-3 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{topic.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {topic.solvedCount} of {topic.totalQuestions} solved
                          {topic.attemptedCount > 0 ? ` · ${topic.attemptedCount} in progress` : ''}
                        </p>
                      </div>
                      <Button size="sm" variant="ghost" to={`/dsa?topic=${encodeURIComponent(topic.slug)}`}>
                        Practice
                      </Button>
                    </div>
                    <div className="mt-2">
                      <ProgressBar value={topic.percentage} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Learning roadmaps</CardTitle>
                <CardDescription>
                  {roadmapOverview.totalRoadmaps > 0
                    ? `${roadmapOverview.completedRoadmaps} of ${roadmapOverview.totalRoadmaps} tracks completed · ${roadmapOverview.completedTasks}/${roadmapOverview.totalTasks} tasks`
                    : 'Placement prep milestones and guided study checklists'}
                </CardDescription>
              </div>
              <Button size="sm" variant="ghost" to="/roadmaps">
                All roadmaps
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {(roadmapOverview.items || []).length === 0 ? (
              <EmptyState
                icon={Map}
                title="No roadmaps available yet"
                description="Create a personal roadmap or follow published placement tracks."
                action={
                  <Button size="sm" variant="secondary" to="/roadmaps">
                    Explore roadmaps
                  </Button>
                }
              />
            ) : (
              <div className="space-y-4">
                {roadmapOverview.items.map((roadmap) => (
                  <div key={roadmap.id}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <Link
                        to={`/roadmaps/${roadmap.slug}`}
                        className="truncate font-medium hover:text-brand-600 dark:hover:text-brand-400"
                      >
                        {roadmap.title}
                      </Link>
                      <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                        {formatRoadmapProgressLabel(roadmap.progress)}
                      </span>
                    </div>
                    <div className="mt-1.5">
                      <ProgressBar value={roadmap.progress?.percentage} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Mock interviews</CardTitle>
                <CardDescription>
                  {mockOverview.totalInterviews > 0
                    ? `${mockOverview.completedCount} completed · ${mockOverview.scheduledCount} scheduled · Avg ${formatRatingDisplay(mockOverview.averageRating)}`
                    : 'Schedule interviews, record answers, and track self-ratings'}
                </CardDescription>
              </div>
              <Button size="sm" variant="ghost" to="/mock-interviews">
                Open sessions
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {(mockOverview.recent || []).length === 0 ? (
              <EmptyState
                icon={MessagesSquare}
                title="No mock interviews scheduled"
                description="Start a practice mock interview round to benchmark readiness."
                action={
                  <Button size="sm" variant="secondary" to="/mock-interviews">
                    Schedule interview
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {mockOverview.recent.map((session) => (
                  <li key={session.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to="/mock-interviews"
                          className="truncate text-sm font-medium hover:text-brand-600 dark:hover:text-brand-400"
                        >
                          {session.title}
                        </Link>
                        <Badge tone={INTERVIEW_STATUS_TONES[session.status] || 'gray'} size="sm">
                          {INTERVIEW_STATUS_LABELS[session.status] || session.status}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {INTERVIEW_TYPE_LABELS[session.interviewType] || session.interviewType}
                        {session.role ? ` · ${session.role}` : ''} · {session.questionCount} questions
                      </p>
                    </div>
                    <div className="shrink-0 text-right text-xs text-slate-500 dark:text-slate-400">
                      {session.rating ? (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                          <Star className="h-3.5 w-3.5" aria-hidden="true" /> {session.rating}/5
                        </span>
                      ) : (
                        <span>{formatShortDate(session.scheduledAt || session.completedAt)}</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
