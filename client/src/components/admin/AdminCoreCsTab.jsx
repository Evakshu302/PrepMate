import { useCallback, useEffect, useState } from 'react';
import { BookOpen, EyeOff, HelpCircle, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { getApiErrorMessage } from '../../api/auth';
import { mcqsApi } from '../../api/mcqs';
import { subjectsApi } from '../../api/subjects';
import { topicsApi } from '../../api/topics';
import Alert from '../ui/Alert';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import Input from '../ui/Input';
import Modal from '../ui/Modal';
import Select from '../ui/Select';
import Textarea from '../ui/Textarea';
import EmptyState from '../common/EmptyState';
import ErrorState from '../common/ErrorState';
import Skeleton from '../common/Skeleton';

export default function AdminCoreCsTab({ onDataChanged }) {
  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [mcqs, setMcqs] = useState([]);
  const [subjectFilter, setSubjectFilter] = useState('');
  const [searchDraft, setSearchDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  // Subject modal state
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState(null);
  const [subName, setSubName] = useState('');
  const [subSlug, setSubSlug] = useState('');
  const [subDescription, setSubDescription] = useState('');
  const [subOrder, setSubOrder] = useState('0');
  const [savingSubject, setSavingSubject] = useState(false);
  const [subjectError, setSubjectError] = useState('');

  // MCQ modal state
  const [mcqModalOpen, setMcqModalOpen] = useState(false);
  const [editingMcq, setEditingMcq] = useState(null);
  const [mcqSubjectId, setMcqSubjectId] = useState('');
  const [mcqTopicId, setMcqTopicId] = useState('');
  const [mcqQuestion, setMcqQuestion] = useState('');
  const [mcqOptions, setMcqOptions] = useState(['', '', '', '']);
  const [mcqCorrectIdx, setMcqCorrectIdx] = useState('0');
  const [mcqDifficulty, setMcqDifficulty] = useState('easy');
  const [mcqExplanation, setMcqExplanation] = useState('');
  const [mcqActive, setMcqActive] = useState(true);
  const [savingMcq, setSavingMcq] = useState(false);
  const [mcqError, setMcqError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [subRes, topRes, mcqRes] = await Promise.all([
        subjectsApi.list({ limit: 100 }),
        topicsApi.list({ limit: 100 }),
        mcqsApi.list({
          includeAnswers: 'true',
          includeInactive: 'true',
          limit: 50,
          subject: subjectFilter || undefined,
          search: searchQuery || undefined,
        }),
      ]);
      const loadedSubs = subRes?.items || [];
      setSubjects(loadedSubs);
      setTopics(topRes?.items || []);
      setMcqs(mcqRes?.items || []);
      setMcqSubjectId((prev) => prev || loadedSubs[0]?.id || '');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load Core CS subjects and MCQs.'));
    } finally {
      setLoading(false);
    }
  }, [searchQuery, subjectFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openNewSubjectModal() {
    setSubjectError('');
    setEditingSubject(null);
    setSubName('');
    setSubSlug('');
    setSubDescription('');
    setSubOrder('0');
    setSubjectModalOpen(true);
  }

  function openEditSubjectModal(sub) {
    setSubjectError('');
    setEditingSubject(sub);
    setSubName(sub.name);
    setSubSlug(sub.slug);
    setSubDescription(sub.description || '');
    setSubOrder(String(sub.order ?? 0));
    setSubjectModalOpen(true);
  }

  async function handleSaveSubject(event) {
    event.preventDefault();
    setSubjectError('');
    if (!subName.trim()) {
      setSubjectError('Subject name is required.');
      return;
    }

    setSavingSubject(true);
    try {
      const payload = {
        name: subName.trim(),
        ...(subSlug.trim() ? { slug: subSlug.trim().toLowerCase() } : {}),
        description: subDescription.trim(),
        order: Number(subOrder) || 0,
      };
      if (editingSubject) {
        await subjectsApi.update(editingSubject.id, payload);
        setActionNotice(`Updated subject "${payload.name}".`);
      } else {
        await subjectsApi.create(payload);
        setActionNotice(`Created subject "${payload.name}".`);
      }
      setSubjectModalOpen(false);
      await loadData();
      onDataChanged?.();
    } catch (err) {
      setSubjectError(getApiErrorMessage(err, 'Could not save subject.'));
    } finally {
      setSavingSubject(false);
    }
  }

  async function handleDeleteSubject(sub) {
    setActionError('');
    setActionNotice('');
    try {
      await subjectsApi.remove(sub.id);
      setActionNotice(`Deleted subject "${sub.name}".`);
      await loadData();
      onDataChanged?.();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not delete subject.'));
    }
  }

  function openNewMcqModal() {
    setMcqError('');
    setEditingMcq(null);
    setMcqSubjectId(subjects[0]?.id || '');
    setMcqTopicId('');
    setMcqQuestion('');
    setMcqOptions(['', '', '', '']);
    setMcqCorrectIdx('0');
    setMcqDifficulty('easy');
    setMcqExplanation('');
    setMcqActive(true);
    setMcqModalOpen(true);
  }

  function openEditMcqModal(item) {
    setMcqError('');
    setEditingMcq(item);
    setMcqSubjectId(item.subject?.id || item.subject || subjects[0]?.id || '');
    setMcqTopicId(item.topic?.id || item.topic || '');
    setMcqQuestion(item.question);
    setMcqOptions(item.options?.length === 4 ? [...item.options] : ['', '', '', '']);
    setMcqCorrectIdx(String(item.correctOptionIndex ?? 0));
    setMcqDifficulty(item.difficulty || 'easy');
    setMcqExplanation(item.explanation || '');
    setMcqActive(item.isActive !== false);
    setMcqModalOpen(true);
  }

  async function handleSaveMcq(event) {
    event.preventDefault();
    setMcqError('');
    const cleanedOpts = mcqOptions.map((opt) => opt.trim());
    if (!mcqSubjectId || !mcqQuestion.trim() || cleanedOpts.some((opt) => !opt)) {
      setMcqError('Subject, question stem, and all 4 options are required.');
      return;
    }

    setSavingMcq(true);
    try {
      const payload = {
        subject: mcqSubjectId,
        topic: mcqTopicId || null,
        question: mcqQuestion.trim(),
        options: cleanedOpts,
        correctOptionIndex: Number(mcqCorrectIdx),
        difficulty: mcqDifficulty,
        explanation: mcqExplanation.trim(),
        isActive: mcqActive,
      };
      if (editingMcq) {
        await mcqsApi.update(editingMcq.id, payload);
        setActionNotice('Updated MCQ.');
      } else {
        await mcqsApi.create(payload);
        setActionNotice('Created MCQ.');
      }
      setMcqModalOpen(false);
      await loadData();
      onDataChanged?.();
    } catch (err) {
      setMcqError(getApiErrorMessage(err, 'Could not save MCQ.'));
    } finally {
      setSavingMcq(false);
    }
  }

  async function handleToggleMcqActive(item) {
    setActionError('');
    setActionNotice('');
    try {
      const nextActive = item.isActive === false;
      await mcqsApi.update(item.id, { isActive: nextActive });
      setActionNotice(nextActive ? 'MCQ published.' : 'MCQ hidden.');
      await loadData();
      onDataChanged?.();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not update MCQ status.'));
    }
  }

  async function handleDeleteMcq(item) {
    setActionError('');
    setActionNotice('');
    try {
      await mcqsApi.remove(item.id);
      setActionNotice('Deleted MCQ.');
      await loadData();
      onDataChanged?.();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not delete MCQ.'));
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (error) {
    return <ErrorState title="Could not load Core CS content" description={error} onRetry={loadData} />;
  }

  return (
    <div className="space-y-6">
      {actionError && <Alert tone="danger">{actionError}</Alert>}
      {actionNotice && <Alert tone="success">{actionNotice}</Alert>}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Core CS Subjects ({subjects.length})</CardTitle>
              <CardDescription>Manage Operating Systems, DBMS, Networks, and OOP subjects.</CardDescription>
            </div>
            <Button size="sm" onClick={openNewSubjectModal}>
              <Plus className="h-4 w-4" aria-hidden="true" /> New subject
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {subjects.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No subjects yet"
              description="Create a subject before adding MCQs."
              action={
                <Button size="sm" onClick={openNewSubjectModal}>
                  Create subject
                </Button>
              }
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {subjects.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-slate-100">{sub.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      /{sub.slug} · {sub.mcqCount ?? 0} MCQs
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openEditSubjectModal(sub)} aria-label={`Edit ${sub.name}`}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteSubject(sub)}
                      aria-label={`Delete ${sub.name}`}
                      className="text-slate-500 hover:text-danger-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>MCQ Bank ({mcqs.length})</CardTitle>
              <CardDescription>Create, edit answer keys/explanations, or hide MCQs.</CardDescription>
            </div>
            <Button size="sm" onClick={openNewMcqModal} disabled={subjects.length === 0}>
              <Plus className="h-4 w-4" aria-hidden="true" /> New MCQ
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setSearchQuery(searchDraft.trim());
            }}
            className="grid gap-3 md:grid-cols-12"
          >
            <div className="md:col-span-6">
              <Input
                placeholder="Search MCQs..."
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
              />
            </div>
            <div className="md:col-span-4">
              <Select value={subjectFilter} onChange={(event) => setSubjectFilter(event.target.value)}>
                <option value="">All subjects</option>
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="md:col-span-2">
              <Button type="submit" variant="secondary" className="w-full">
                <Search className="h-4 w-4" aria-hidden="true" /> Filter
              </Button>
            </div>
          </form>

          {mcqs.length === 0 ? (
            <EmptyState icon={HelpCircle} title="No MCQs found" description="Add MCQs to populate quizzes." />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {mcqs.map((mcq) => (
                <div key={mcq.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="primary" size="sm">
                        {mcq.subject?.name || 'Subject'}
                      </Badge>
                      {mcq.difficulty && (
                        <Badge tone={mcq.difficulty} size="sm">
                          {mcq.difficulty}
                        </Badge>
                      )}
                      {mcq.isActive === false && (
                        <Badge tone="danger" size="sm">
                          <EyeOff className="h-3 w-3" aria-hidden="true" /> Hidden
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">{mcq.question}</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Answer: Option {String.fromCharCode(65 + (mcq.correctOptionIndex ?? 0))} (
                      {mcq.options?.[mcq.correctOptionIndex ?? 0] || ''})
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => openEditMcqModal(mcq)}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleToggleMcqActive(mcq)}>
                      {mcq.isActive === false ? 'Publish' : 'Hide'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteMcq(mcq)}
                      className="text-slate-500 hover:text-danger-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={subjectModalOpen}
        onClose={() => !savingSubject && setSubjectModalOpen(false)}
        title={editingSubject ? 'Edit Subject' : 'Create Subject'}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setSubjectModalOpen(false)} disabled={savingSubject}>
              Cancel
            </Button>
            <Button type="submit" form="admin-subject-form" size="sm" loading={savingSubject}>
              {editingSubject ? 'Update subject' : 'Create subject'}
            </Button>
          </div>
        }
      >
        <form id="admin-subject-form" onSubmit={handleSaveSubject} className="space-y-4">
          {subjectError && <Alert tone="danger">{subjectError}</Alert>}
          <Input label="Name" value={subName} onChange={(e) => setSubName(e.target.value)} required />
          <Input label="Slug (optional)" value={subSlug} onChange={(e) => setSubSlug(e.target.value)} placeholder="auto-generated" />
          <Input label="Order" type="number" value={subOrder} onChange={(e) => setSubOrder(e.target.value)} />
          <Textarea label="Description" value={subDescription} onChange={(e) => setSubDescription(e.target.value)} rows={3} />
        </form>
      </Modal>

      <Modal
        open={mcqModalOpen}
        onClose={() => !savingMcq && setMcqModalOpen(false)}
        title={editingMcq ? 'Edit MCQ' : 'Create MCQ'}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setMcqModalOpen(false)} disabled={savingMcq}>
              Cancel
            </Button>
            <Button type="submit" form="admin-mcq-form" size="sm" loading={savingMcq}>
              {editingMcq ? 'Save MCQ' : 'Create MCQ'}
            </Button>
          </div>
        }
      >
        <form id="admin-mcq-form" onSubmit={handleSaveMcq} className="space-y-3">
          {mcqError && <Alert tone="danger">{mcqError}</Alert>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Subject" value={mcqSubjectId} onChange={(e) => setMcqSubjectId(e.target.value)}>
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </Select>
            <Select label="Difficulty" value={mcqDifficulty} onChange={(e) => setMcqDifficulty(e.target.value)}>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </Select>
          </div>
          <Select label="Related topic (optional)" value={mcqTopicId} onChange={(e) => setMcqTopicId(e.target.value)}>
            <option value="">None</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
          <Textarea label="Question" value={mcqQuestion} onChange={(e) => setMcqQuestion(e.target.value)} rows={3} required />
          <div className="grid gap-2 sm:grid-cols-2">
            {mcqOptions.map((opt, idx) => (
              <Input
                key={idx}
                label={`Option ${String.fromCharCode(65 + idx)}`}
                value={opt}
                onChange={(e) =>
                  setMcqOptions((prev) => prev.map((row, i) => (i === idx ? e.target.value : row)))
                }
                required
              />
            ))}
          </div>
          <Select label="Correct option" value={mcqCorrectIdx} onChange={(e) => setMcqCorrectIdx(e.target.value)}>
            <option value="0">Option A</option>
            <option value="1">Option B</option>
            <option value="2">Option C</option>
            <option value="3">Option D</option>
          </Select>
          <Textarea label="Explanation" value={mcqExplanation} onChange={(e) => setMcqExplanation(e.target.value)} rows={2} />
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input type="checkbox" checked={mcqActive} onChange={(e) => setMcqActive(e.target.checked)} />
            Published (visible in MCQ practice)
          </label>
        </form>
      </Modal>
    </div>
  );
}
