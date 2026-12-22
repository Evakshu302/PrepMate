import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  MessagesSquare,
  Plus,
  Search,
  Star,
  Trash2,
  XCircle,
} from 'lucide-react';
import { getApiErrorMessage } from '../../api/auth';
import { mcqsApi } from '../../api/mcqs';
import { mockInterviewsApi } from '../../api/mockInterviews';
import { questionsApi } from '../../api/questions';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import Skeleton from '../../components/common/Skeleton';
import { formatShortDate } from '../../utils/dashboard';
import {
  formatRatingDisplay,
  INTERVIEW_STATUS_LABELS,
  INTERVIEW_STATUS_TONES,
  INTERVIEW_TYPE_LABELS,
  parseCustomPromptsText,
} from '../../utils/phase12';

function InterviewsSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading mock interviews">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="space-y-2 py-4">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-7 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardContent className="space-y-3 py-5">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </CardContent>
        </Card>
        <Card className="lg:col-span-7">
          <CardContent className="space-y-4 py-5">
            <Skeleton className="h-6 w-52" />
            <Skeleton className="h-28 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function MockInterviewsPage() {
  const [searchDraft, setSearchDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const [interviews, setInterviews] = useState([]);
  const [summary, setSummary] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedInterview, setSelectedInterview] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  // Editable answer & completion drafts
  const [answerDrafts, setAnswerDrafts] = useState({});
  const [feedbackDraft, setFeedbackDraft] = useState('');
  const [ratingDraft, setRatingDraft] = useState('');
  const [durationDraft, setDurationDraft] = useState('');
  const [savingAnswers, setSavingAnswers] = useState(false);
  const [savingComplete, setSavingComplete] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  // Create modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newType, setNewType] = useState('mixed');
  const [newDifficulty, setNewDifficulty] = useState('mixed');
  const [newDuration, setNewDuration] = useState('45');
  const [newScheduledAt, setNewScheduledAt] = useState('');
  const [newAutoPick, setNewAutoPick] = useState('2');
  const [newPromptsText, setNewPromptsText] = useState('');
  const [selectedQuestionIds, setSelectedQuestionIds] = useState([]);
  const [selectedMcqIds, setSelectedMcqIds] = useState([]);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  // Add questions modal state
  const [addQOpen, setAddQOpen] = useState(false);
  const [addPromptsText, setAddPromptsText] = useState('');
  const [addAutoPick, setAddAutoPick] = useState('0');
  const [addQuestionIds, setAddQuestionIds] = useState([]);
  const [addMcqIds, setAddMcqIds] = useState([]);
  const [addingQuestions, setAddingQuestions] = useState(false);
  const [addQError, setAddQError] = useState('');

  // Real DB bank options for create/add modals
  const [bankQuestions, setBankQuestions] = useState([]);
  const [bankMcqs, setBankMcqs] = useState([]);
  const [bankLoaded, setBankLoaded] = useState(false);

  const syncSelectedDrafts = useCallback((interview) => {
    setSelectedInterview(interview);
    if (!interview) {
      setAnswerDrafts({});
      setFeedbackDraft('');
      setRatingDraft('');
      setDurationDraft('');
      return;
    }
    const drafts = {};
    for (const q of interview.questions || []) {
      drafts[q.id] = {
        userAnswer: q.userAnswer || '',
        selfScore: q.selfScore ? String(q.selfScore) : '',
        notes: q.notes || '',
      };
    }
    setAnswerDrafts(drafts);
    setFeedbackDraft(interview.feedback || '');
    setRatingDraft(interview.rating ? String(interview.rating) : '');
    setDurationDraft(interview.duration ? String(interview.duration) : '45');
  }, []);

  const loadInterviewDetail = useCallback(
    async (id) => {
      if (!id) {
        syncSelectedDrafts(null);
        return;
      }
      setDetailLoading(true);
      setActionError('');
      try {
        const interview = await mockInterviewsApi.getById(id);
        syncSelectedDrafts(interview);
      } catch (err) {
        setActionError(getApiErrorMessage(err, 'Could not load interview details.'));
      } finally {
        setDetailLoading(false);
      }
    },
    [syncSelectedDrafts],
  );

  const loadInterviews = useCallback(
    async (isRetry = false, preferredId = null) => {
      if (isRetry) setRetrying(true);
      else setLoading(true);
      setError('');
      try {
        const result = await mockInterviewsApi.list({
          status: statusFilter || undefined,
          interviewType: typeFilter || undefined,
          search: searchQuery || undefined,
          limit: 50,
        });
        const items = result?.items || [];
        setInterviews(items);
        setSummary(result?.summary || null);

        const nextId = preferredId || (items.some((i) => i.id === selectedId) ? selectedId : items[0]?.id || null);
        setSelectedId(nextId);
        if (nextId) {
          const detail = await mockInterviewsApi.getById(nextId);
          syncSelectedDrafts(detail);
        } else {
          syncSelectedDrafts(null);
        }
      } catch (err) {
        setError(getApiErrorMessage(err, 'Could not load mock interviews.'));
      } finally {
        setLoading(false);
        setRetrying(false);
      }
    },
    [searchQuery, selectedId, statusFilter, syncSelectedDrafts, typeFilter],
  );

  useEffect(() => {
    loadInterviews(false);
    // Intentionally triggered when filters change; loadInterviews manages initial selected item
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, statusFilter, typeFilter]);

  async function ensureBankLoaded() {
    if (bankLoaded) return;
    try {
      const [qRes, mRes] = await Promise.all([questionsApi.list({ limit: 30 }), mcqsApi.list({ limit: 30 })]);
      setBankQuestions(qRes?.items || []);
      setBankMcqs(mRes?.items || []);
      setBankLoaded(true);
    } catch {
      // Non-fatal: users can still enter custom prompts even if bank fetch fails
    }
  }

  function openCreateModal() {
    setCreateError('');
    setCreateOpen(true);
    ensureBankLoaded();
  }

  function openAddQuestionsModal() {
    setAddQError('');
    setAddPromptsText('');
    setAddAutoPick('0');
    setAddQuestionIds([]);
    setAddMcqIds([]);
    setAddQOpen(true);
    ensureBankLoaded();
  }

  function toggleIdSelection(list, setter, id) {
    setter(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }

  async function handleCreateSubmit(event) {
    event.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      const prompts = parseCustomPromptsText(newPromptsText);
      const created = await mockInterviewsApi.create({
        title: newTitle.trim() || undefined,
        role: newRole.trim() || undefined,
        interviewType: newType,
        difficulty: newDifficulty,
        duration: newDuration ? Number(newDuration) : 45,
        scheduledAt: newScheduledAt ? new Date(newScheduledAt).toISOString() : undefined,
        autoPickCount: Number(newAutoPick) || 0,
        questionIds: selectedQuestionIds,
        mcqIds: selectedMcqIds,
        prompts,
      });
      setNewTitle('');
      setNewRole('');
      setNewPromptsText('');
      setSelectedQuestionIds([]);
      setSelectedMcqIds([]);
      setCreateOpen(false);
      setActionNotice('Mock interview created.');
      await loadInterviews(true, created.id);
    } catch (err) {
      setCreateError(getApiErrorMessage(err, 'Could not create mock interview.'));
    } finally {
      setCreating(false);
    }
  }

  async function handleAddQuestionsSubmit(event) {
    event.preventDefault();
    if (!selectedInterview) return;
    setAddQError('');
    const prompts = parseCustomPromptsText(addPromptsText);
    const autoPickCount = Number(addAutoPick) || 0;
    if (prompts.length === 0 && addQuestionIds.length === 0 && addMcqIds.length === 0 && autoPickCount === 0) {
      setAddQError('Select questions from the bank, choose auto-pick count, or enter custom prompts.');
      return;
    }

    setAddingQuestions(true);
    try {
      const updated = await mockInterviewsApi.addQuestions(selectedInterview.id, {
        questionIds: addQuestionIds,
        mcqIds: addMcqIds,
        prompts,
        autoPickCount,
      });
      syncSelectedDrafts(updated);
      setAddQOpen(false);
      setActionNotice('Questions added to session.');
      await loadInterviews(true, updated.id);
    } catch (err) {
      setAddQError(getApiErrorMessage(err, 'Could not add questions.'));
    } finally {
      setAddingQuestions(false);
    }
  }

  function updateAnswerDraft(questionId, field, value) {
    setAnswerDrafts((prev) => ({
      ...prev,
      [questionId]: {
        ...(prev[questionId] || { userAnswer: '', selfScore: '', notes: '' }),
        [field]: value,
      },
    }));
  }

  function buildAnswerPayload() {
    if (!selectedInterview) return [];
    const payload = [];
    for (const q of selectedInterview.questions || []) {
      const draft = answerDrafts[q.id];
      if (!draft) continue;
      const entry = { questionId: q.id };
      let hasData = false;
      if (draft.userAnswer !== undefined && draft.userAnswer !== q.userAnswer) {
        entry.userAnswer = draft.userAnswer;
        hasData = true;
      } else if (draft.userAnswer && draft.userAnswer.trim()) {
        entry.userAnswer = draft.userAnswer;
        hasData = true;
      }
      if (draft.selfScore) {
        entry.selfScore = Number(draft.selfScore);
        hasData = true;
      }
      if (draft.notes !== undefined && draft.notes.trim()) {
        entry.notes = draft.notes;
        hasData = true;
      }
      if (hasData) payload.push(entry);
    }
    return payload;
  }

  async function handleSaveAnswers() {
    if (!selectedInterview) return;
    setActionError('');
    setActionNotice('');
    const answers = buildAnswerPayload();
    if (answers.length === 0) {
      setActionError('Enter at least one answer, self-score, or note to save.');
      return;
    }

    setSavingAnswers(true);
    try {
      const updated = await mockInterviewsApi.submitAnswers(selectedInterview.id, answers);
      syncSelectedDrafts(updated);
      setActionNotice('Answers and self-scores saved.');
      await loadInterviews(true, updated.id);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not save interview answers.'));
    } finally {
      setSavingAnswers(false);
    }
  }

  async function handleCompleteOrUpdateFeedback(event) {
    event.preventDefault();
    if (!selectedInterview) return;
    setActionError('');
    setActionNotice('');
    setSavingComplete(true);

    try {
      const payload = {
        feedback: feedbackDraft.trim(),
        ...(ratingDraft ? { rating: Number(ratingDraft) } : {}),
        ...(durationDraft ? { duration: Number(durationDraft) } : {}),
      };

      let updatedInterview;
      if (selectedInterview.status === 'completed') {
        updatedInterview = await mockInterviewsApi.update(selectedInterview.id, payload);
        setActionNotice('Feedback and rating updated.');
      } else {
        const answers = buildAnswerPayload();
        const result = await mockInterviewsApi.complete(selectedInterview.id, {
          ...payload,
          ...(answers.length > 0 ? { answers } : {}),
        });
        updatedInterview = result.interview;
        setActionNotice('Mock interview marked completed.');
      }
      syncSelectedDrafts(updatedInterview);
      await loadInterviews(true, updatedInterview.id);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not save interview feedback.'));
    } finally {
      setSavingComplete(false);
    }
  }

  async function handleCancelInterview() {
    if (!selectedInterview) return;
    setActionError('');
    setActionNotice('');
    setUpdatingStatus(true);
    try {
      const updated = await mockInterviewsApi.update(selectedInterview.id, { status: 'cancelled' });
      syncSelectedDrafts(updated);
      setActionNotice('Mock interview marked cancelled.');
      await loadInterviews(true, updated.id);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not cancel mock interview.'));
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleDeleteInterview(id) {
    setActionError('');
    setActionNotice('');
    setDeletingId(id);
    try {
      await mockInterviewsApi.remove(id);
      const nextFallback = interviews.find((item) => item.id !== id)?.id || null;
      setSelectedId(nextFallback);
      setActionNotice('Mock interview deleted.');
      await loadInterviews(true, nextFallback);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not delete mock interview.'));
    } finally {
      setDeletingId(null);
    }
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    setSearchQuery(searchDraft.trim());
  }

  function clearFilters() {
    setSearchDraft('');
    setSearchQuery('');
    setStatusFilter('');
    setTypeFilter('');
  }

  const hasFilters = Boolean(searchQuery || statusFilter || typeFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Mock Interviews</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create interview sessions, answer practice prompts, record self-reviews, and track performance.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" to="/dashboard">
            Back to dashboard
          </Button>
          <Button size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New mock interview
          </Button>
        </div>
      </div>

      {actionError && <Alert tone="danger">{actionError}</Alert>}
      {actionNotice && <Alert tone="success">{actionNotice}</Alert>}

      {loading ? (
        <InterviewsSkeleton />
      ) : error ? (
        <ErrorState
          title="Failed to load mock interviews"
          description={error}
          onRetry={() => loadInterviews(true)}
          retrying={retrying}
        />
      ) : (
        <>
          {summary && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="py-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Total sessions
                  </p>
                  <p className="mt-1 text-2xl font-bold">{summary.totalInterviews}</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {summary.completedCount} completed · {summary.scheduledCount} scheduled
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="py-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Average rating
                  </p>
                  <p className="mt-1 text-2xl font-bold">{formatRatingDisplay(summary.averageRating)}</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Across {summary.ratedCount} rated sessions
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="py-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Questions answered
                  </p>
                  <p className="mt-1 text-2xl font-bold">{summary.answeredQuestions}</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Of {summary.totalQuestions} interview prompts
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="py-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Avg question self-score
                  </p>
                  <p className="mt-1 text-2xl font-bold">{formatRatingDisplay(summary.averageSelfScore)}</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Self-assessment across responses
                  </p>
                </CardContent>
              </Card>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <Card>
                <CardContent className="py-4">
                  <form onSubmit={handleSearchSubmit} className="space-y-3">
                    <Input
                      placeholder="Search by title or target role..."
                      value={searchDraft}
                      onChange={(event) => setSearchDraft(event.target.value)}
                      aria-label="Search mock interviews"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Select
                        value={statusFilter}
                        onChange={(event) => setStatusFilter(event.target.value)}
                        aria-label="Filter by status"
                      >
                        <option value="">All statuses</option>
                        <option value="scheduled">Scheduled</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </Select>
                      <Select
                        value={typeFilter}
                        onChange={(event) => setTypeFilter(event.target.value)}
                        aria-label="Filter by interview type"
                      >
                        <option value="">All types</option>
                        <option value="mixed">Mixed Round</option>
                        <option value="dsa">DSA Coding</option>
                        <option value="core-cs">Core CS</option>
                        <option value="behavioral">Behavioral</option>
                      </Select>
                    </div>
                    <div className="flex gap-2">
                      <Button type="submit" size="sm" variant="secondary" className="flex-1">
                        <Search className="h-4 w-4" aria-hidden="true" /> Filter
                      </Button>
                      {hasFilters && (
                        <Button type="button" size="sm" variant="ghost" onClick={clearFilters}>
                          Reset
                        </Button>
                      )}
                    </div>
                  </form>
                </CardContent>
              </Card>

              {interviews.length === 0 ? (
                <Card>
                  <CardContent className="py-8">
                    <EmptyState
                      icon={MessagesSquare}
                      title={hasFilters ? 'No matching sessions' : 'No mock interviews yet'}
                      description={
                        hasFilters
                          ? 'Try clearing filters to see all sessions.'
                          : 'Schedule a mock interview session and pick DSA, Core CS, or custom behavioral questions.'
                      }
                      action={
                        hasFilters ? (
                          <Button size="sm" variant="secondary" onClick={clearFilters}>
                            Clear filters
                          </Button>
                        ) : (
                          <Button size="sm" onClick={openCreateModal}>
                            Create session
                          </Button>
                        )
                      }
                    />
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {interviews.map((item) => {
                    const isActive = selectedId === item.id;
                    return (
                      <Card
                        key={item.id}
                        className={isActive ? 'ring-2 ring-brand-500 dark:ring-brand-400' : ''}
                      >
                        <CardContent className="py-4">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(item.id);
                              loadInterviewDetail(item.id);
                            }}
                            className="w-full text-left"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {item.title}
                              </span>
                              <Badge tone={INTERVIEW_STATUS_TONES[item.status] || 'gray'} size="sm">
                                {INTERVIEW_STATUS_LABELS[item.status] || item.status}
                              </Badge>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span>{INTERVIEW_TYPE_LABELS[item.interviewType] || item.interviewType}</span>
                              {item.role && <span>· {item.role}</span>}
                              <span>· {formatShortDate(item.completedAt || item.scheduledAt || item.createdAt)}</span>
                            </div>
                            <div className="mt-2 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                              <span>
                                {item.stats?.answeredCount ?? 0} / {item.stats?.totalQuestions ?? 0} answered
                              </span>
                              {item.rating ? (
                                <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                                  <Star className="h-3.5 w-3.5" aria-hidden="true" /> {item.rating}/5
                                </span>
                              ) : null}
                            </div>
                          </button>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-7">
              {detailLoading ? (
                <Card>
                  <CardContent className="space-y-4 py-6">
                    <Skeleton className="h-6 w-56" />
                    <Skeleton className="h-24 w-full" />
                    <Skeleton className="h-24 w-full" />
                  </CardContent>
                </Card>
              ) : !selectedInterview ? (
                <Card>
                  <CardContent className="py-12">
                    <EmptyState
                      icon={ClipboardList}
                      title="Select a mock interview session"
                      description="Choose a session from the list or create a new mock interview to start answering prompts."
                      action={
                        <Button size="sm" onClick={openCreateModal}>
                          New mock interview
                        </Button>
                      }
                    />
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-6">
                  <Card>
                    <CardHeader>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone={INTERVIEW_STATUS_TONES[selectedInterview.status] || 'gray'} size="sm">
                              {INTERVIEW_STATUS_LABELS[selectedInterview.status] || selectedInterview.status}
                            </Badge>
                            <Badge tone="gray" size="sm">
                              {INTERVIEW_TYPE_LABELS[selectedInterview.interviewType] || selectedInterview.interviewType}
                            </Badge>
                            {selectedInterview.role && (
                              <Badge tone="gray" size="sm">
                                {selectedInterview.role}
                              </Badge>
                            )}
                          </div>
                          <CardTitle className="text-xl">{selectedInterview.title}</CardTitle>
                          <CardDescription className="flex flex-wrap items-center gap-3">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                              {formatShortDate(selectedInterview.scheduledAt || selectedInterview.createdAt)}
                            </span>
                            {selectedInterview.duration && <span>· {selectedInterview.duration} min</span>}
                            <span>
                              · {selectedInterview.stats?.answeredCount ?? 0}/{selectedInterview.stats?.totalQuestions ?? 0} answered
                            </span>
                          </CardDescription>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {selectedInterview.status === 'scheduled' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={handleCancelInterview}
                              loading={updatingStatus}
                            >
                              <XCircle className="h-4 w-4" aria-hidden="true" />
                              Cancel session
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteInterview(selectedInterview.id)}
                            loading={deletingId === selectedInterview.id}
                            className="text-slate-500 hover:text-danger-600"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                            Delete
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                  </Card>

                  <Card>
                    <CardHeader>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <CardTitle>Interview Prompts & Answers</CardTitle>
                          <CardDescription>
                            Write structured responses and assign a 1–5 self-evaluation per prompt.
                          </CardDescription>
                        </div>
                        {selectedInterview.status !== 'cancelled' && (
                          <Button size="sm" variant="secondary" onClick={openAddQuestionsModal}>
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            Add prompts
                          </Button>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      {selectedInterview.questions.length === 0 ? (
                        <EmptyState
                          icon={MessagesSquare}
                          title="No questions in this session yet"
                          description="Add coding problems, Core CS MCQs, or custom prompts to practice."
                          action={
                            selectedInterview.status !== 'cancelled' ? (
                              <Button size="sm" onClick={openAddQuestionsModal}>
                                Add prompts
                              </Button>
                            ) : null
                          }
                        />
                      ) : (
                        <>
                          {selectedInterview.questions.map((question, idx) => {
                            const draft = answerDrafts[question.id] || { userAnswer: '', selfScore: '', notes: '' };
                            const readOnly = selectedInterview.status === 'cancelled';
                            return (
                              <div
                                key={question.id}
                                className="rounded-lg border border-slate-200 p-4 dark:border-slate-800"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                      Q{idx + 1}
                                    </span>
                                    {question.category && (
                                      <Badge tone="primary" size="sm">
                                        {question.category}
                                      </Badge>
                                    )}
                                    {question.difficulty && (
                                      <Badge tone={question.difficulty} size="sm">
                                        {question.difficulty}
                                      </Badge>
                                    )}
                                  </div>
                                  {question.referenceSlug && (
                                    <Link
                                      to={`/dsa/${question.referenceSlug}`}
                                      className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
                                    >
                                      Open problem <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                    </Link>
                                  )}
                                </div>

                                <p className="mt-2 whitespace-pre-wrap text-sm font-medium text-slate-900 dark:text-slate-100">
                                  {question.prompt}
                                </p>

                                <div className="mt-3 space-y-3">
                                  <Textarea
                                    label="Your answer"
                                    rows={3}
                                    disabled={readOnly}
                                    placeholder="Outline your approach, complexity, or key concepts..."
                                    value={draft.userAnswer}
                                    onChange={(event) =>
                                      updateAnswerDraft(question.id, 'userAnswer', event.target.value)
                                    }
                                  />
                                  <div className="grid gap-3 sm:grid-cols-2">
                                    <Select
                                      label="Self-score (1-5)"
                                      disabled={readOnly}
                                      value={draft.selfScore}
                                      onChange={(event) =>
                                        updateAnswerDraft(question.id, 'selfScore', event.target.value)
                                      }
                                    >
                                      <option value="">Not scored</option>
                                      <option value="1">1 - Needs work</option>
                                      <option value="2">2 - Partial</option>
                                      <option value="3">3 - Acceptable</option>
                                      <option value="4">4 - Strong</option>
                                      <option value="5">5 - Excellent</option>
                                    </Select>
                                    <Input
                                      label="Notes"
                                      disabled={readOnly}
                                      placeholder="Follow-up or edge cases to review"
                                      value={draft.notes}
                                      onChange={(event) =>
                                        updateAnswerDraft(question.id, 'notes', event.target.value)
                                      }
                                    />
                                  </div>
                                </div>
                              </div>
                            );
                          })}

                          {selectedInterview.status !== 'cancelled' && (
                            <div className="flex justify-end">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={handleSaveAnswers}
                                loading={savingAnswers}
                              >
                                Save answers
                              </Button>
                            </div>
                          )}
                        </>
                      )}
                    </CardContent>
                  </Card>

                  {selectedInterview.status !== 'cancelled' && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Feedback & Session Outcome</CardTitle>
                        <CardDescription>
                          Record overall interview notes and mark the session complete to update your performance stats.
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <form onSubmit={handleCompleteOrUpdateFeedback} className="space-y-4">
                          <div className="grid gap-4 sm:grid-cols-2">
                            <Select
                              label="Overall rating (1-5)"
                              value={ratingDraft}
                              onChange={(event) => setRatingDraft(event.target.value)}
                            >
                              <option value="">Select rating</option>
                              <option value="1">1 - Poor</option>
                              <option value="2">2 - Below target</option>
                              <option value="3">3 - Meets bar</option>
                              <option value="4">4 - Strong</option>
                              <option value="5">5 - Exceptional</option>
                            </Select>
                            <Input
                              label="Duration (minutes)"
                              type="number"
                              min={5}
                              max={240}
                              value={durationDraft}
                              onChange={(event) => setDurationDraft(event.target.value)}
                            />
                          </div>
                          <Textarea
                            label="Interview feedback"
                            rows={3}
                            placeholder="Summarize strengths, weak areas, and follow-up action items..."
                            value={feedbackDraft}
                            onChange={(event) => setFeedbackDraft(event.target.value)}
                          />
                          <div className="flex justify-end">
                            <Button type="submit" size="sm" loading={savingComplete}>
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              {selectedInterview.status === 'completed'
                                ? 'Update feedback & rating'
                                : 'Complete mock interview'}
                            </Button>
                          </div>
                        </form>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <Modal
        open={createOpen}
        onClose={() => !creating && setCreateOpen(false)}
        title="Schedule Mock Interview"
        description="Configure your session focus, auto-picked DB problems, or custom prompts."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button type="submit" form="create-mock-form" size="sm" loading={creating}>
              Create session
            </Button>
          </div>
        }
      >
        <form id="create-mock-form" onSubmit={handleCreateSubmit} className="space-y-4">
          {createError && <Alert tone="danger">{createError}</Alert>}
          <Input
            label="Session title"
            placeholder="e.g. SDE Intern Mock Round 1"
            value={newTitle}
            onChange={(event) => setNewTitle(event.target.value)}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Target role"
              placeholder="e.g. SDE-1"
              value={newRole}
              onChange={(event) => setNewRole(event.target.value)}
            />
            <Input
              label="Duration (minutes)"
              type="number"
              min={5}
              max={240}
              value={newDuration}
              onChange={(event) => setNewDuration(event.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Round type" value={newType} onChange={(event) => setNewType(event.target.value)}>
              <option value="mixed">Mixed (DSA + Core CS)</option>
              <option value="dsa">DSA Coding</option>
              <option value="core-cs">Core CS MCQs</option>
              <option value="behavioral">Behavioral</option>
            </Select>
            <Select
              label="Difficulty"
              value={newDifficulty}
              onChange={(event) => setNewDifficulty(event.target.value)}
            >
              <option value="mixed">Mixed</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Scheduled date & time"
              type="datetime-local"
              value={newScheduledAt}
              onChange={(event) => setNewScheduledAt(event.target.value)}
            />
            <Input
              label="Auto-pick from DB (0-10)"
              type="number"
              min={0}
              max={10}
              value={newAutoPick}
              onChange={(event) => setNewAutoPick(event.target.value)}
            />
          </div>
          <Textarea
            label="Custom prompts (one per line)"
            rows={3}
            placeholder="Explain how a hash map resolves collisions."
            value={newPromptsText}
            onChange={(event) => setNewPromptsText(event.target.value)}
          />
          {bankQuestions.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Include specific coding problems ({selectedQuestionIds.length} selected)
              </p>
              <div className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                {bankQuestions.map((q) => (
                  <label key={q.id} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={selectedQuestionIds.includes(q.id)}
                      onChange={() => toggleIdSelection(selectedQuestionIds, setSelectedQuestionIds, q.id)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600"
                    />
                    <span className="truncate">{q.title}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
          {bankMcqs.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Include specific Core CS MCQs ({selectedMcqIds.length} selected)
              </p>
              <div className="max-h-24 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                {bankMcqs.map((m) => (
                  <label key={m.id} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={selectedMcqIds.includes(m.id)}
                      onChange={() => toggleIdSelection(selectedMcqIds, setSelectedMcqIds, m.id)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600"
                    />
                    <span className="truncate">{m.question}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </form>
      </Modal>

      <Modal
        open={addQOpen}
        onClose={() => !addingQuestions && setAddQOpen(false)}
        title="Add Interview Prompts"
        description="Pull more real questions from PrepMate's bank or write custom interview prompts."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setAddQOpen(false)} disabled={addingQuestions}>
              Cancel
            </Button>
            <Button type="submit" form="add-mock-q-form" size="sm" loading={addingQuestions}>
              Add prompts
            </Button>
          </div>
        }
      >
        <form id="add-mock-q-form" onSubmit={handleAddQuestionsSubmit} className="space-y-4">
          {addQError && <Alert tone="danger">{addQError}</Alert>}
          <Input
            label="Auto-pick from DB (0-10)"
            type="number"
            min={0}
            max={10}
            value={addAutoPick}
            onChange={(event) => setAddAutoPick(event.target.value)}
          />
          <Textarea
            label="Custom prompts (one per line)"
            rows={3}
            placeholder="Describe a tradeoff you made in a recent project."
            value={addPromptsText}
            onChange={(event) => setAddPromptsText(event.target.value)}
          />
          {bankQuestions.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Coding problems ({addQuestionIds.length} selected)
              </p>
              <div className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                {bankQuestions.map((q) => (
                  <label key={q.id} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={addQuestionIds.includes(q.id)}
                      onChange={() => toggleIdSelection(addQuestionIds, setAddQuestionIds, q.id)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600"
                    />
                    <span className="truncate">{q.title}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
          {bankMcqs.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Core CS MCQs ({addMcqIds.length} selected)
              </p>
              <div className="max-h-24 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                {bankMcqs.map((m) => (
                  <label key={m.id} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={addMcqIds.includes(m.id)}
                      onChange={() => toggleIdSelection(addMcqIds, setAddMcqIds, m.id)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600"
                    />
                    <span className="truncate">{m.question}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
