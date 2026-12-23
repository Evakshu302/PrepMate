import { useCallback, useEffect, useState } from 'react';
import { Code2, EyeOff, FolderTree, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { getApiErrorMessage } from '../../api/auth';
import { questionsApi } from '../../api/questions';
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
import {
  formatCommaSeparatedList,
  parseCommaSeparatedList,
  parseLineSeparatedList,
} from '../../utils/admin';

const EMPTY_EXAMPLE = { input: '', output: '', explanation: '' };
const EMPTY_TEST_CASE = { input: '', expectedOutput: '', isHidden: true };

export default function AdminDsaTab({ onDataChanged }) {
  const [topics, setTopics] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [searchDraft, setSearchDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  // Topic modal state
  const [topicModalOpen, setTopicModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState(null);
  const [topicName, setTopicName] = useState('');
  const [topicSlug, setTopicSlug] = useState('');
  const [topicDescription, setTopicDescription] = useState('');
  const [topicOrder, setTopicOrder] = useState('0');
  const [savingTopic, setSavingTopic] = useState(false);
  const [topicError, setTopicError] = useState('');

  // Question modal state
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [qTitle, setQTitle] = useState('');
  const [qSlug, setQSlug] = useState('');
  const [qTopicId, setQTopicId] = useState('');
  const [qDifficulty, setQDifficulty] = useState('easy');
  const [qDescription, setQDescription] = useState('');
  const [qConstraints, setQConstraints] = useState('');
  const [qEditorial, setQEditorial] = useState('');
  const [qCompanies, setQCompanies] = useState('');
  const [qTags, setQTags] = useState('');
  const [qHints, setQHints] = useState('');
  const [qExamples, setQExamples] = useState([{ ...EMPTY_EXAMPLE }]);
  const [qTestCases, setQTestCases] = useState([{ ...EMPTY_TEST_CASE }]);
  const [qIsActive, setQIsActive] = useState(true);
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [questionError, setQuestionError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [topicsRes, questionsRes] = await Promise.all([
        topicsApi.list({ limit: 100 }),
        questionsApi.list({
          includeInactive: 'true',
          limit: 50,
          search: searchQuery || undefined,
          difficulty: difficultyFilter || undefined,
        }),
      ]);
      const loadedTopics = topicsRes?.items || [];
      setTopics(loadedTopics);
      setQuestions(questionsRes?.items || []);
      setQTopicId((prev) => prev || loadedTopics[0]?.id || '');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load topics and questions.'));
    } finally {
      setLoading(false);
    }
  }, [difficultyFilter, searchQuery]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openNewTopicModal() {
    setTopicError('');
    setEditingTopic(null);
    setTopicName('');
    setTopicSlug('');
    setTopicDescription('');
    setTopicOrder('0');
    setTopicModalOpen(true);
  }

  function openEditTopicModal(topic) {
    setTopicError('');
    setEditingTopic(topic);
    setTopicName(topic.name);
    setTopicSlug(topic.slug);
    setTopicDescription(topic.description || '');
    setTopicOrder(String(topic.order ?? 0));
    setTopicModalOpen(true);
  }

  async function handleSaveTopic(event) {
    event.preventDefault();
    setTopicError('');
    if (!topicName.trim()) {
      setTopicError('Topic name is required.');
      return;
    }

    setSavingTopic(true);
    try {
      const payload = {
        name: topicName.trim(),
        ...(topicSlug.trim() ? { slug: topicSlug.trim().toLowerCase() } : {}),
        description: topicDescription.trim(),
        order: Number(topicOrder) || 0,
      };
      if (editingTopic) {
        await topicsApi.update(editingTopic.id, payload);
        setActionNotice(`Updated topic "${payload.name}".`);
      } else {
        await topicsApi.create(payload);
        setActionNotice(`Created topic "${payload.name}".`);
      }
      setTopicModalOpen(false);
      await loadData();
      onDataChanged?.();
    } catch (err) {
      setTopicError(getApiErrorMessage(err, 'Could not save topic.'));
    } finally {
      setSavingTopic(false);
    }
  }

  async function handleDeleteTopic(topic) {
    setActionError('');
    setActionNotice('');
    try {
      await topicsApi.remove(topic.id);
      setActionNotice(`Deleted topic "${topic.name}".`);
      await loadData();
      onDataChanged?.();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not delete topic.'));
    }
  }

  function openNewQuestionModal() {
    setQuestionError('');
    setEditingQuestion(null);
    setQTitle('');
    setQSlug('');
    setQTopicId(topics[0]?.id || '');
    setQDifficulty('easy');
    setQDescription('');
    setQConstraints('');
    setQEditorial('');
    setQCompanies('');
    setQTags('');
    setQHints('');
    setQExamples([{ ...EMPTY_EXAMPLE }]);
    setQTestCases([{ ...EMPTY_TEST_CASE }]);
    setQIsActive(true);
    setQuestionModalOpen(true);
  }

  async function openEditQuestionModal(summary) {
    setQuestionError('');
    setActionError('');
    try {
      const detail = await questionsApi.getBySlug(summary.slug, { includeTestCases: 'true' });
      setEditingQuestion(detail);
      setQTitle(detail.title);
      setQSlug(detail.slug);
      setQTopicId(detail.topic?.id || detail.topic || topics[0]?.id || '');
      setQDifficulty(detail.difficulty);
      setQDescription(detail.description || '');
      setQConstraints(detail.constraints || '');
      setQEditorial(detail.editorial || '');
      setQCompanies(formatCommaSeparatedList(detail.companies));
      setQTags(formatCommaSeparatedList(detail.tags));
      setQHints((detail.hints || []).join('\n'));
      setQExamples(detail.examples?.length ? detail.examples.map((ex) => ({ ...EMPTY_EXAMPLE, ...ex })) : []);
      setQTestCases(detail.testCases?.length ? detail.testCases : []);
      setQIsActive(detail.isActive !== false);
      setQuestionModalOpen(true);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not load question details.'));
    }
  }

  async function handleSaveQuestion(event) {
    event.preventDefault();
    setQuestionError('');
    if (!qTitle.trim() || !qDescription.trim() || !qTopicId) {
      setQuestionError('Title, topic, and description are required.');
      return;
    }

    const cleanedExamples = qExamples
      .filter((ex) => ex.input.trim() || ex.output.trim())
      .map((ex) => ({
        input: ex.input,
        output: ex.output,
        ...(ex.explanation?.trim() ? { explanation: ex.explanation.trim() } : {}),
      }));

    const cleanedTestCases = qTestCases
      .filter((tc) => tc.input.trim() || tc.expectedOutput.trim())
      .map((tc) => ({
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        isHidden: tc.isHidden !== false,
      }));

    setSavingQuestion(true);
    try {
      const payload = {
        title: qTitle.trim(),
        ...(qSlug.trim() ? { slug: qSlug.trim().toLowerCase() } : {}),
        topic: qTopicId,
        difficulty: qDifficulty,
        description: qDescription,
        constraints: qConstraints.trim(),
        editorial: qEditorial.trim(),
        companies: parseCommaSeparatedList(qCompanies),
        tags: parseCommaSeparatedList(qTags),
        hints: parseLineSeparatedList(qHints),
        examples: cleanedExamples,
        testCases: cleanedTestCases,
        isActive: qIsActive,
      };

      if (editingQuestion) {
        await questionsApi.update(editingQuestion.id, payload);
        setActionNotice(`Updated question "${payload.title}".`);
      } else {
        await questionsApi.create(payload);
        setActionNotice(`Created question "${payload.title}".`);
      }
      setQuestionModalOpen(false);
      await loadData();
      onDataChanged?.();
    } catch (err) {
      setQuestionError(getApiErrorMessage(err, 'Could not save question.'));
    } finally {
      setSavingQuestion(false);
    }
  }

  async function handleToggleQuestionActive(q) {
    setActionError('');
    setActionNotice('');
    try {
      const nextActive = q.isActive === false;
      await questionsApi.update(q.id, { isActive: nextActive });
      setActionNotice(`${nextActive ? 'Published' : 'Hidden'} question "${q.title}".`);
      await loadData();
      onDataChanged?.();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not update question status.'));
    }
  }

  async function handleDeleteQuestion(q) {
    setActionError('');
    setActionNotice('');
    try {
      await questionsApi.remove(q.id);
      setActionNotice(`Deleted question "${q.title}".`);
      await loadData();
      onDataChanged?.();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not delete question.'));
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
    return <ErrorState title="Could not load DSA catalog" description={error} onRetry={loadData} />;
  }

  return (
    <div className="space-y-6">
      {actionError && <Alert tone="danger">{actionError}</Alert>}
      {actionNotice && <Alert tone="success">{actionNotice}</Alert>}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>DSA Topics ({topics.length})</CardTitle>
              <CardDescription>Organize problem tracks and parent/subtopic categories.</CardDescription>
            </div>
            <Button size="sm" onClick={openNewTopicModal}>
              <Plus className="h-4 w-4" aria-hidden="true" /> New topic
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {topics.length === 0 ? (
            <EmptyState
              icon={FolderTree}
              title="No topics created yet"
              description="Create a DSA topic before publishing coding problems."
              action={
                <Button size="sm" onClick={openNewTopicModal}>
                  Create topic
                </Button>
              }
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {topics.map((topic) => (
                <div
                  key={topic.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-slate-100">{topic.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      /{topic.slug} · {topic.questionCount ?? 0} questions
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openEditTopicModal(topic)} aria-label={`Edit ${topic.name}`}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteTopic(topic)}
                      aria-label={`Delete ${topic.name}`}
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
              <CardTitle>DSA Coding Questions ({questions.length})</CardTitle>
              <CardDescription>Create, update, hide, or restore coding problems and test cases.</CardDescription>
            </div>
            <Button size="sm" onClick={openNewQuestionModal} disabled={topics.length === 0}>
              <Plus className="h-4 w-4" aria-hidden="true" /> New question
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
                placeholder="Search questions by title, tag, or company..."
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
              />
            </div>
            <div className="md:col-span-4">
              <Select value={difficultyFilter} onChange={(event) => setDifficultyFilter(event.target.value)}>
                <option value="">All difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </Select>
            </div>
            <div className="md:col-span-2">
              <Button type="submit" variant="secondary" className="w-full">
                <Search className="h-4 w-4" aria-hidden="true" /> Filter
              </Button>
            </div>
          </form>

          {questions.length === 0 ? (
            <EmptyState
              icon={Code2}
              title="No questions found"
              description="Add a coding question or clear your filters."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {questions.map((q) => (
                <div key={q.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-900 dark:text-slate-100">{q.title}</span>
                      <Badge tone={q.difficulty} size="sm">
                        {q.difficulty}
                      </Badge>
                      {q.isActive === false && (
                        <Badge tone="danger" size="sm">
                          <EyeOff className="h-3 w-3" aria-hidden="true" /> Hidden
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {q.topic?.name || 'No topic'} · Companies: {formatCommaSeparatedList(q.companies) || 'None'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => openEditQuestionModal(q)}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleToggleQuestionActive(q)}>
                      {q.isActive === false ? 'Publish' : 'Hide'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteQuestion(q)}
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
        open={topicModalOpen}
        onClose={() => !savingTopic && setTopicModalOpen(false)}
        title={editingTopic ? 'Edit Topic' : 'Create Topic'}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setTopicModalOpen(false)} disabled={savingTopic}>
              Cancel
            </Button>
            <Button type="submit" form="admin-topic-form" size="sm" loading={savingTopic}>
              {editingTopic ? 'Update topic' : 'Create topic'}
            </Button>
          </div>
        }
      >
        <form id="admin-topic-form" onSubmit={handleSaveTopic} className="space-y-4">
          {topicError && <Alert tone="danger">{topicError}</Alert>}
          <Input label="Name" value={topicName} onChange={(e) => setTopicName(e.target.value)} required />
          <Input label="Slug (optional)" value={topicSlug} onChange={(e) => setTopicSlug(e.target.value)} placeholder="auto-generated-from-name" />
          <Input label="Order" type="number" value={topicOrder} onChange={(e) => setTopicOrder(e.target.value)} />
          <Textarea label="Description" value={topicDescription} onChange={(e) => setTopicDescription(e.target.value)} rows={3} />
        </form>
      </Modal>

      <Modal
        open={questionModalOpen}
        onClose={() => !savingQuestion && setQuestionModalOpen(false)}
        title={editingQuestion ? 'Edit Question' : 'Create Question'}
        description="Configure problem details, test cases, and publication state."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setQuestionModalOpen(false)} disabled={savingQuestion}>
              Cancel
            </Button>
            <Button type="submit" form="admin-question-form" size="sm" loading={savingQuestion}>
              {editingQuestion ? 'Save question' : 'Create question'}
            </Button>
          </div>
        }
      >
        <form id="admin-question-form" onSubmit={handleSaveQuestion} className="space-y-3">
          {questionError && <Alert tone="danger">{questionError}</Alert>}
          <Input label="Title" value={qTitle} onChange={(e) => setQTitle(e.target.value)} required />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Topic" value={qTopicId} onChange={(e) => setQTopicId(e.target.value)}>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
            <Select label="Difficulty" value={qDifficulty} onChange={(e) => setQDifficulty(e.target.value)}>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </Select>
          </div>
          <Input label="Slug (optional)" value={qSlug} onChange={(e) => setQSlug(e.target.value)} placeholder="auto-generated" />
          <Textarea label="Problem description" value={qDescription} onChange={(e) => setQDescription(e.target.value)} rows={4} required />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Companies (comma-separated)" value={qCompanies} onChange={(e) => setQCompanies(e.target.value)} placeholder="Google, Amazon" />
            <Input label="Tags (comma-separated)" value={qTags} onChange={(e) => setQTags(e.target.value)} placeholder="arrays, hashmap" />
          </div>
          <Textarea label="Constraints" value={qConstraints} onChange={(e) => setQConstraints(e.target.value)} rows={2} />
          <Textarea label="Hints (one per line)" value={qHints} onChange={(e) => setQHints(e.target.value)} rows={2} />
          <Textarea label="Editorial" value={qEditorial} onChange={(e) => setQEditorial(e.target.value)} rows={2} />

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Examples</span>
              <Button type="button" size="sm" variant="ghost" onClick={() => setQExamples((prev) => [...prev, { ...EMPTY_EXAMPLE }])}>
                + Add example
              </Button>
            </div>
            {qExamples.map((ex, idx) => (
              <div key={idx} className="grid gap-2 rounded-lg border border-slate-200 p-2 dark:border-slate-800 sm:grid-cols-2">
                <Input
                  placeholder="Input"
                  value={ex.input}
                  onChange={(e) =>
                    setQExamples((prev) => prev.map((row, i) => (i === idx ? { ...row, input: e.target.value } : row)))
                  }
                />
                <Input
                  placeholder="Output"
                  value={ex.output}
                  onChange={(e) =>
                    setQExamples((prev) => prev.map((row, i) => (i === idx ? { ...row, output: e.target.value } : row)))
                  }
                />
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Judge Test Cases</span>
              <Button type="button" size="sm" variant="ghost" onClick={() => setQTestCases((prev) => [...prev, { ...EMPTY_TEST_CASE }])}>
                + Add test case
              </Button>
            </div>
            {qTestCases.map((tc, idx) => (
              <div key={idx} className="space-y-2 rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    placeholder="Stdin"
                    value={tc.input}
                    onChange={(e) =>
                      setQTestCases((prev) => prev.map((row, i) => (i === idx ? { ...row, input: e.target.value } : row)))
                    }
                  />
                  <Input
                    placeholder="Expected output"
                    value={tc.expectedOutput}
                    onChange={(e) =>
                      setQTestCases((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, expectedOutput: e.target.value } : row)),
                      )
                    }
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <input
                    type="checkbox"
                    checked={tc.isHidden !== false}
                    onChange={(e) =>
                      setQTestCases((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, isHidden: e.target.checked } : row)),
                      )
                    }
                  />
                  Hidden test case
                </label>
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input type="checkbox" checked={qIsActive} onChange={(e) => setQIsActive(e.target.checked)} />
            Published (visible to students)
          </label>
        </form>
      </Modal>
    </div>
  );
}
