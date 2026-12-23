import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Eye, FileCheck, Search, ShieldAlert, Trash2, XCircle } from 'lucide-react';
import { getApiErrorMessage } from '../../api/auth';
import { adminApi } from '../../api/admin';
import { experiencesApi } from '../../api/experiences';
import Alert from '../ui/Alert';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import Input from '../ui/Input';
import Select from '../ui/Select';
import EmptyState from '../common/EmptyState';
import ErrorState from '../common/ErrorState';
import Skeleton from '../common/Skeleton';
import { formatShortDate } from '../../utils/dashboard';
import { EXPERIENCE_STATUS_LABELS, EXPERIENCE_STATUS_TONES } from '../../utils/admin';

export default function AdminModerationTab({ onDataChanged }) {
  const [statusFilter, setStatusFilter] = useState('pending');
  const [searchDraft, setSearchDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [experiences, setExperiences] = useState([]);
  const [queue, setQueue] = useState(null);
  const [notesById, setNotesById] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [busyKey, setBusyKey] = useState(null);

  const loadModeration = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [expRes, queueRes] = await Promise.all([
        adminApi.listExperiences({
          status: statusFilter,
          search: searchQuery || undefined,
          limit: 50,
        }),
        adminApi.getModerationQueue({ limit: 30 }),
      ]);
      const items = expRes?.items || [];
      setExperiences(items);
      setQueue(queueRes || null);
      setNotesById((prev) => {
        const next = { ...prev };
        for (const item of items) {
          if (next[item.id] === undefined && item.moderationNote) {
            next[item.id] = item.moderationNote;
          }
        }
        return next;
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load moderation queue.'));
    } finally {
      setLoading(false);
    }
  }, [searchQuery, statusFilter]);

  useEffect(() => {
    loadModeration();
  }, [loadModeration]);

  async function handleModerateExperience(id, status) {
    setActionError('');
    setActionNotice('');
    setBusyKey(`exp:${id}`);
    try {
      await adminApi.moderateExperience(id, {
        status,
        moderationNote: (notesById[id] || '').trim(),
      });
      setActionNotice(`Marked experience as ${status}.`);
      await loadModeration();
      onDataChanged?.();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not update experience status.'));
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDeleteExperience(id) {
    setActionError('');
    setActionNotice('');
    setBusyKey(`exp-del:${id}`);
    try {
      await experiencesApi.remove(id);
      setActionNotice('Interview experience deleted.');
      await loadModeration();
      onDataChanged?.();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not delete experience.'));
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRestoreContent(entityType, id, label) {
    setActionError('');
    setActionNotice('');
    setBusyKey(`${entityType}:${id}`);
    try {
      await adminApi.moderateContent(entityType, id, { isActive: true });
      setActionNotice(`Published / restored ${label}.`);
      await loadModeration();
      onDataChanged?.();
    } catch (err) {
      setActionError(getApiErrorMessage(err, `Could not restore ${entityType}.`));
    } finally {
      setBusyKey(null);
    }
  }

  const flaggedQuestions = queue?.flaggedContent?.questions || [];
  const flaggedMcqs = queue?.flaggedContent?.mcqs || [];
  const flaggedCompanies = queue?.flaggedContent?.companies || [];
  const privateRoadmaps = queue?.flaggedContent?.roadmaps || [];
  const totalHiddenItems = flaggedQuestions.length + flaggedMcqs.length + flaggedCompanies.length;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Interview Experience Moderation</CardTitle>
          <CardDescription>
            Approve verified student interview breakdowns or reject low-quality submissions with feedback notes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setSearchQuery(searchDraft.trim());
            }}
            className="grid gap-3 md:grid-cols-12"
          >
            <div className="md:col-span-6">
              <Input
                placeholder="Search experiences by title, role, or text..."
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
              />
            </div>
            <div className="md:col-span-4">
              <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="pending">Pending review</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="all">All statuses</option>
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
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
      ) : error ? (
        <ErrorState title="Could not load moderation queue" description={error} onRetry={loadModeration} />
      ) : (
        <>
          {experiences.length === 0 ? (
            <Card>
              <CardContent className="py-8">
                <EmptyState
                  icon={FileCheck}
                  title="No interview experiences in this view"
                  description="All submissions matching your filter have been processed."
                />
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {experiences.map((exp) => (
                <Card key={exp.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={EXPERIENCE_STATUS_TONES[exp.status] || 'gray'} size="sm">
                            {EXPERIENCE_STATUS_LABELS[exp.status] || exp.status}
                          </Badge>
                          {exp.company?.name && (
                            <Badge tone="primary" size="sm">
                              {exp.company.name}
                            </Badge>
                          )}
                          {exp.role && (
                            <Badge tone="gray" size="sm">
                              {exp.role}
                            </Badge>
                          )}
                        </div>
                        <CardTitle className="text-base">{exp.title}</CardTitle>
                        <CardDescription>
                          Submitted by {exp.author?.name || 'Anonymous'}
                          {exp.author?.email ? ` (${exp.author.email})` : ''} · {formatShortDate(exp.createdAt)}
                        </CardDescription>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteExperience(exp.id)}
                        loading={busyKey === `exp-del:${exp.id}`}
                        className="text-slate-500 hover:text-danger-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                      {exp.experience}
                    </p>
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="min-w-[220px] flex-1">
                        <Input
                          label="Moderation note (optional)"
                          placeholder="Reason for approval or rejection..."
                          value={notesById[exp.id] ?? ''}
                          onChange={(event) =>
                            setNotesById((prev) => ({ ...prev, [exp.id]: event.target.value }))
                          }
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={busyKey === `exp:${exp.id}`}
                          onClick={() => handleModerateExperience(exp.id, 'approved')}
                        >
                          <CheckCircle2 className="h-4 w-4 text-success-600" aria-hidden="true" /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          loading={busyKey === `exp:${exp.id}`}
                          onClick={() => handleModerateExperience(exp.id, 'rejected')}
                          className="text-danger-600 hover:bg-danger-50 dark:hover:bg-danger-500/15"
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" /> Reject
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle>Hidden & Draft Content Queue ({totalHiddenItems})</CardTitle>
                  <CardDescription>
                    Review deactivated questions, MCQs, and companies or promote private roadmaps to public tracks.
                  </CardDescription>
                </div>
                <ShieldAlert className="h-5 w-5 text-warning-600 dark:text-amber-400" aria-hidden="true" />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {totalHiddenItems === 0 && privateRoadmaps.length === 0 ? (
                <EmptyState
                  icon={Eye}
                  title="No hidden or draft items pending"
                  description="Deactivated questions, MCQs, companies, or private roadmaps will appear here."
                />
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {flaggedQuestions.map((item) => (
                    <div key={`q-${item.id}`} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge tone="warning" size="sm">
                            Hidden Question
                          </Badge>
                          <span className="truncate text-sm font-medium">{item.title}</span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {item.topic || 'General'} · {item.difficulty}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busyKey === `question:${item.id}`}
                        onClick={() => handleRestoreContent('question', item.id, item.title)}
                      >
                        Publish
                      </Button>
                    </div>
                  ))}

                  {flaggedMcqs.map((item) => (
                    <div key={`m-${item.id}`} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge tone="warning" size="sm">
                            Hidden MCQ
                          </Badge>
                          <span className="truncate text-sm font-medium">{item.question}</span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{item.subject || 'Core CS'}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busyKey === `mcq:${item.id}`}
                        onClick={() => handleRestoreContent('mcq', item.id, 'MCQ')}
                      >
                        Publish
                      </Button>
                    </div>
                  ))}

                  {flaggedCompanies.map((item) => (
                    <div key={`c-${item.id}`} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge tone="warning" size="sm">
                            Hidden Company
                          </Badge>
                          <span className="truncate text-sm font-medium">{item.name}</span>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busyKey === `company:${item.id}`}
                        onClick={() => handleRestoreContent('company', item.id, item.name)}
                      >
                        Activate
                      </Button>
                    </div>
                  ))}

                  {privateRoadmaps.map((item) => (
                    <div key={`r-${item.id}`} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge tone="gray" size="sm">
                            Private Roadmap
                          </Badge>
                          <span className="truncate text-sm font-medium">{item.title}</span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Created by {item.createdBy?.name || 'User'}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busyKey === `roadmap:${item.id}`}
                        onClick={() => handleRestoreContent('roadmap', item.id, item.title)}
                      >
                        Make public
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
