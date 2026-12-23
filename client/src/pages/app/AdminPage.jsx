import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  Building2,
  Code2,
  FileCheck,
  RefreshCw,
  Shield,
  Users,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getApiErrorMessage } from '../../api/auth';
import { adminApi } from '../../api/admin';
import AdminCompaniesTab from '../../components/admin/AdminCompaniesTab';
import AdminCoreCsTab from '../../components/admin/AdminCoreCsTab';
import AdminDsaTab from '../../components/admin/AdminDsaTab';
import AdminModerationTab from '../../components/admin/AdminModerationTab';
import AdminUsersTab from '../../components/admin/AdminUsersTab';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import Skeleton from '../../components/common/Skeleton';
import { formatShortDate } from '../../utils/dashboard';
import { EXPERIENCE_STATUS_LABELS, EXPERIENCE_STATUS_TONES, USER_ROLE_LABELS, USER_ROLE_TONES } from '../../utils/admin';

const TABS = [
  { id: 'overview', label: 'Overview', icon: Shield },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'dsa', label: 'Topics & Questions', icon: Code2 },
  { id: 'core-cs', label: 'Subjects & MCQs', icon: BookOpen },
  { id: 'companies', label: 'Companies', icon: Building2 },
  { id: 'moderation', label: 'Moderation', icon: FileCheck },
];

export default function AdminPage() {
  const { isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadStats = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const result = await adminApi.getStats();
      setStats(result);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load admin statistics.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) {
      loadStats(false);
    }
  }, [isAdmin, loadStats]);

  if (!isAdmin) {
    return (
      <ErrorState
        title="Admin authorization required"
        description="You do not have permission to access platform administration."
      />
    );
  }

  const pendingCount = stats?.moderation?.experiencesPending ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Monitor platform activity, manage accounts and preparation catalog, and moderate submissions.
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => loadStats(true)} loading={refreshing}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Refresh stats
        </Button>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800" role="tablist">
        {TABS.map(({ id, label, icon: Icon }) => {
          const isSelected = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isSelected
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
              {id === 'moderation' && pendingCount > 0 && (
                <Badge tone={isSelected ? 'gray' : 'warning'} size="sm">
                  {pendingCount}
                </Badge>
              )}
            </button>
          );
        })}
      </div>

      {activeTab === 'overview' && (
        <>
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Card key={i}>
                  <CardContent className="space-y-2 py-5">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-8 w-16" />
                    <Skeleton className="h-3 w-36" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : error ? (
            <ErrorState title="Could not load platform stats" description={error} onRetry={() => loadStats(true)} />
          ) : stats ? (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <CardContent className="py-5">
                    <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      <span>Platform users</span>
                      <Users className="h-4 w-4 text-brand-600" aria-hidden="true" />
                    </div>
                    <p className="mt-2 text-3xl font-bold">{stats.users.total}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {stats.users.active} active · {stats.users.inactive} deactivated · {stats.users.recentSignups7d} new (7d)
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="py-5">
                    <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      <span>DSA & Core CS</span>
                      <Code2 className="h-4 w-4 text-brand-600" aria-hidden="true" />
                    </div>
                    <p className="mt-2 text-3xl font-bold">{stats.content.questionsTotal + stats.content.mcqsTotal}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {stats.content.questionsActive} questions ({stats.content.topics} topics) · {stats.content.mcqsActive} MCQs ({stats.content.subjects} subjects)
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="py-5">
                    <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      <span>Companies & Tracks</span>
                      <Building2 className="h-4 w-4 text-brand-600" aria-hidden="true" />
                    </div>
                    <p className="mt-2 text-3xl font-bold">{stats.content.companiesActive}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {stats.content.companiesTotal} total companies · {stats.content.roadmapsPublic}/{stats.content.roadmapsTotal} public roadmaps
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="py-5">
                    <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      <span>Engagement & Review</span>
                      <Activity className="h-4 w-4 text-brand-600" aria-hidden="true" />
                    </div>
                    <p className="mt-2 text-3xl font-bold">{stats.moderation.experiencesPending}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Pending experiences · {stats.engagement.submissionsTotal} submissions · {stats.engagement.quizAttemptsTotal} quizzes
                    </p>
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <CardTitle>Pending Interview Experiences</CardTitle>
                        <CardDescription>Submissions awaiting admin approval or rejection</CardDescription>
                      </div>
                      <Button size="sm" variant="ghost" onClick={() => setActiveTab('moderation')}>
                        Open moderation
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {(stats.recent?.pendingExperiences || []).length === 0 ? (
                      <EmptyState
                        icon={FileCheck}
                        title="No pending experiences"
                        description="Submitted interview experiences requiring review will show up here."
                      />
                    ) : (
                      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                        {stats.recent.pendingExperiences.map((exp) => (
                          <li key={exp.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">{exp.title}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {exp.company?.name || 'Company'} · {exp.author?.name || 'Anonymous'}
                              </p>
                            </div>
                            <Badge tone={EXPERIENCE_STATUS_TONES[exp.status] || 'gray'} size="sm">
                              {EXPERIENCE_STATUS_LABELS[exp.status] || exp.status}
                            </Badge>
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
                        <CardTitle>Recent Accounts</CardTitle>
                        <CardDescription>Latest registered platform users</CardDescription>
                      </div>
                      <Button size="sm" variant="ghost" onClick={() => setActiveTab('users')}>
                        Manage users
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {(stats.recent?.users || []).length === 0 ? (
                      <EmptyState icon={Users} title="No users yet" description="Registered users appear here." />
                    ) : (
                      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                        {stats.recent.users.map((u) => (
                          <li key={u.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-sm font-medium">{u.name}</span>
                                <Badge tone={USER_ROLE_TONES[u.role] || 'gray'} size="sm">
                                  {USER_ROLE_LABELS[u.role] || u.role}
                                </Badge>
                              </div>
                              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{u.email}</p>
                            </div>
                            <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                              {formatShortDate(u.createdAt)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          ) : null}
        </>
      )}

      {activeTab === 'users' && <AdminUsersTab onDataChanged={() => loadStats(true)} />}
      {activeTab === 'dsa' && <AdminDsaTab onDataChanged={() => loadStats(true)} />}
      {activeTab === 'core-cs' && <AdminCoreCsTab onDataChanged={() => loadStats(true)} />}
      {activeTab === 'companies' && <AdminCompaniesTab onDataChanged={() => loadStats(true)} />}
      {activeTab === 'moderation' && <AdminModerationTab onDataChanged={() => loadStats(true)} />}
    </div>
  );
}
