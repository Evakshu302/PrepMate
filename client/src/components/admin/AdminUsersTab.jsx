import { useCallback, useEffect, useState } from 'react';
import { Eye, Pencil, Search, ShieldCheck, UserCheck, UserMinus, Users } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getApiErrorMessage } from '../../api/auth';
import { adminApi } from '../../api/admin';
import Alert from '../ui/Alert';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import Input from '../ui/Input';
import Modal from '../ui/Modal';
import Select from '../ui/Select';
import EmptyState from '../common/EmptyState';
import ErrorState from '../common/ErrorState';
import Skeleton from '../common/Skeleton';
import { formatShortDate } from '../../utils/dashboard';
import { USER_ROLE_LABELS, USER_ROLE_TONES } from '../../utils/admin';

export default function AdminUsersTab({ onDataChanged }) {
  const { user: currentUser } = useAuth();
  const [searchDraft, setSearchDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [busyId, setBusyId] = useState(null);

  const [editUser, setEditUser] = useState(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState('student');
  const [editActive, setEditActive] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await adminApi.listUsers({
        page,
        limit: 15,
        search: searchQuery || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
      });
      setUsers(result?.items || []);
      setPagination(result?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load users.'));
    } finally {
      setLoading(false);
    }
  }, [page, roleFilter, searchQuery, statusFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  function openEditModal(target) {
    setEditError('');
    setEditUser(target);
    setEditName(target.name);
    setEditRole(target.role);
    setEditActive(target.isActive !== false);
  }

  async function handleSaveEdit(event) {
    event.preventDefault();
    if (!editUser) return;
    setEditError('');
    if (!editName.trim()) {
      setEditError('Name is required.');
      return;
    }

    setSavingEdit(true);
    try {
      await adminApi.updateUser(editUser.id, {
        name: editName.trim(),
        role: editRole,
        isActive: editActive,
      });
      setEditUser(null);
      setActionNotice('User account updated.');
      await loadUsers();
      onDataChanged?.();
    } catch (err) {
      setEditError(getApiErrorMessage(err, 'Could not update user.'));
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleToggleActive(target) {
    setActionError('');
    setActionNotice('');
    setBusyId(target.id);
    try {
      if (target.isActive !== false) {
        await adminApi.deactivateUser(target.id);
        setActionNotice(`Deactivated ${target.email}. Active sessions were revoked.`);
      } else {
        await adminApi.activateUser(target.id);
        setActionNotice(`Reactivated ${target.email}.`);
      }
      await loadUsers();
      onDataChanged?.();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not update user status.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleViewDetail(id) {
    setDetailData(null);
    setDetailLoading(true);
    setActionError('');
    try {
      const detail = await adminApi.getUser(id);
      setDetailData(detail);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not load user activity summary.'));
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>User Management</CardTitle>
          <CardDescription>
            View registered accounts, inspect preparation activity, update roles, or deactivate access.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setSearchQuery(searchDraft.trim());
            }}
            className="grid gap-3 md:grid-cols-12"
          >
            <div className="md:col-span-5">
              <Input
                placeholder="Search by name or email..."
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                aria-label="Search users"
              />
            </div>
            <div className="md:col-span-3">
              <Select
                value={roleFilter}
                onChange={(event) => {
                  setPage(1);
                  setRoleFilter(event.target.value);
                }}
                aria-label="Filter by role"
              >
                <option value="">All roles</option>
                <option value="student">Students</option>
                <option value="admin">Admins</option>
              </Select>
            </div>
            <div className="md:col-span-2">
              <Select
                value={statusFilter}
                onChange={(event) => {
                  setPage(1);
                  setStatusFilter(event.target.value);
                }}
                aria-label="Filter by status"
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Deactivated</option>
              </Select>
            </div>
            <div className="md:col-span-2">
              <Button type="submit" variant="secondary" className="w-full">
                <Search className="h-4 w-4" aria-hidden="true" /> Filter
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {actionError && <Alert tone="danger">{actionError}</Alert>}
      {actionNotice && <Alert tone="success">{actionNotice}</Alert>}

      {loading ? (
        <Card>
          <CardContent className="space-y-3 py-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </CardContent>
        </Card>
      ) : error ? (
        <ErrorState title="Could not load users" description={error} onRetry={loadUsers} />
      ) : users.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <EmptyState
              icon={Users}
              title="No users match your filters"
              description="Try clearing search or filter criteria."
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="divide-y divide-slate-100 py-2 dark:divide-slate-800">
            {users.map((item) => {
              const isSelf = currentUser?.id === item.id;
              const isActive = item.isActive !== false;
              return (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{item.name}</span>
                      <Badge tone={USER_ROLE_TONES[item.role] || 'gray'} size="sm">
                        {item.role === 'admin' && <ShieldCheck className="h-3 w-3" aria-hidden="true" />}
                        {USER_ROLE_LABELS[item.role] || item.role}
                      </Badge>
                      <Badge tone={isActive ? 'success' : 'danger'} size="sm">
                        {isActive ? 'Active' : 'Deactivated'}
                      </Badge>
                      {isSelf && (
                        <Badge tone="gray" size="sm">
                          You
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {item.email} · Joined {formatShortDate(item.createdAt)} · Last login{' '}
                      {formatShortDate(item.lastLoginAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="ghost" onClick={() => handleViewDetail(item.id)}>
                      <Eye className="h-4 w-4" aria-hidden="true" /> Details
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => openEditModal(item)}>
                      <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant={isActive ? 'ghost' : 'secondary'}
                      disabled={isSelf}
                      loading={busyId === item.id}
                      onClick={() => handleToggleActive(item)}
                      className={isActive ? 'text-danger-600 hover:bg-danger-50 dark:hover:bg-danger-500/15' : ''}
                    >
                      {isActive ? (
                        <>
                          <UserMinus className="h-4 w-4" aria-hidden="true" /> Deactivate
                        </>
                      ) : (
                        <>
                          <UserCheck className="h-4 w-4" aria-hidden="true" /> Activate
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              );
            })}

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-3 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} users)
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!pagination.hasPrevPage}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!pagination.hasNextPage}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Modal
        open={Boolean(editUser)}
        onClose={() => !savingEdit && setEditUser(null)}
        title="Update User Account"
        description={editUser ? editUser.email : ''}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setEditUser(null)} disabled={savingEdit}>
              Cancel
            </Button>
            <Button type="submit" form="admin-edit-user-form" size="sm" loading={savingEdit}>
              Save changes
            </Button>
          </div>
        }
      >
        <form id="admin-edit-user-form" onSubmit={handleSaveEdit} className="space-y-4">
          {editError && <Alert tone="danger">{editError}</Alert>}
          <Input
            label="Full name"
            value={editName}
            onChange={(event) => setEditName(event.target.value)}
            required
          />
          <Select
            label="Role"
            value={editRole}
            onChange={(event) => setEditRole(event.target.value)}
            disabled={editUser?.id === currentUser?.id}
          >
            <option value="student">Student</option>
            <option value="admin">Admin</option>
          </Select>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={editActive}
              disabled={editUser?.id === currentUser?.id}
              onChange={(event) => setEditActive(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Account active (unchecked revokes active sessions)
          </label>
        </form>
      </Modal>

      <Modal
        open={detailLoading || Boolean(detailData)}
        onClose={() => {
          setDetailData(null);
          setDetailLoading(false);
        }}
        title={detailData?.user ? detailData.user.name : 'User Details'}
        description={detailData?.user?.email || 'Loading account metrics...'}
        footer={
          <Button variant="secondary" size="sm" onClick={() => setDetailData(null)}>
            Close
          </Button>
        }
      >
        {detailLoading ? (
          <div className="space-y-2 py-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        ) : detailData ? (
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">DSA Solved</p>
              <p className="mt-0.5 text-lg font-bold">{detailData.metrics.solvedCount}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">Code Submissions</p>
              <p className="mt-0.5 text-lg font-bold">{detailData.metrics.submissionsCount}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">Quiz Attempts</p>
              <p className="mt-0.5 text-lg font-bold">{detailData.metrics.quizAttemptsCount}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">Mock Interviews</p>
              <p className="mt-0.5 text-lg font-bold">{detailData.metrics.mockInterviewsCount}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">Bookmarks</p>
              <p className="mt-0.5 text-lg font-bold">{detailData.metrics.bookmarksCount}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">Experiences Shared</p>
              <p className="mt-0.5 text-lg font-bold">{detailData.metrics.experiencesCount}</p>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
