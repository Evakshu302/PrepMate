import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  History,
  RotateCcw,
  Search,
  XCircle,
} from 'lucide-react';
import { subjectsApi } from '../../api/subjects';
import { mcqsApi, quizzesApi } from '../../api/mcqs';
import { getApiErrorMessage } from '../../api/auth';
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
import { formatShortDate } from '../../utils/dashboard';
import { formatDurationSeconds, getScoreTone, OPTION_LETTERS } from '../../utils/quiz';

function AttemptReviewList({ questions = [] }) {
  return (
    <div className="space-y-4">
      {questions.map((item, idx) => (
        <div
          key={item.mcqId || idx}
          className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-800 dark:bg-slate-950"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="font-medium text-slate-900 dark:text-slate-100">
              {idx + 1}. {item.question}
            </p>
            <Badge tone={item.isCorrect ? 'success' : 'danger'} size="sm">
              {item.isCorrect ? 'Correct' : 'Incorrect'}
            </Badge>
          </div>

          <div className="mt-3 space-y-1.5 text-xs">
            {(item.options || []).map((opt, optIdx) => {
              const isSelected = optIdx === item.selectedOptionIndex;
              const isCorrect = optIdx === item.correctOptionIndex;
              let classes = 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900';
              if (isCorrect) {
                classes =
                  'border-emerald-300 bg-success-50 text-success-700 dark:border-success-500/40 dark:bg-success-500/15 dark:text-emerald-300';
              } else if (isSelected && !isCorrect) {
                classes =
                  'border-red-300 bg-danger-50 text-danger-700 dark:border-danger-500/40 dark:bg-danger-500/15 dark:text-red-300';
              }
              return (
                <div key={optIdx} className={`flex items-center justify-between rounded-md border px-3 py-2 ${classes}`}>
                  <span>
                    <span className="font-semibold">{OPTION_LETTERS[optIdx]}.</span> {opt}
                  </span>
                  {isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  {isSelected && !isCorrect && <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />}
                </div>
              );
            })}
          </div>

          {item.explanation && (
            <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <span className="font-semibold">Explanation:</span> {item.explanation}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

export default function SubjectDetailPage() {
  const { slug } = useParams();

  const [subject, setSubject] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');

  const [activeTab, setActiveTab] = useState('practice');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [searchDraft, setSearchDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [mcqs, setMcqs] = useState([]);
  const [mcqsLoading, setMcqsLoading] = useState(true);
  const [mcqsError, setMcqsError] = useState('');

  // Practice mode per-question state
  const [practiceChoices, setPracticeChoices] = useState({});
  const [practiceResults, setPracticeResults] = useState({});
  const [checkingId, setCheckingId] = useState(null);
  const [practiceError, setPracticeError] = useState('');

  // Quiz mode state
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [quizError, setQuizError] = useState('');
  const [quizResult, setQuizResult] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // History state
  const [attempts, setAttempts] = useState([]);
  const [summary, setSummary] = useState({ totalAttempts: 0, averagePercentage: 0, bestPercentage: 0 });
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [reviewAttempt, setReviewAttempt] = useState(null);
  const [reviewLoading, setReviewLoading] = useState(false);

  const loadSubject = useCallback(
    async (isRetry = false) => {
      if (!slug) return;
      if (isRetry) setRetrying(true);
      else setLoading(true);
      setError('');
      setNotFound(false);
      try {
        const doc = await subjectsApi.getBySlug(slug);
        setSubject(doc);
      } catch (err) {
        if (err?.response?.status === 404) setNotFound(true);
        else setError(getApiErrorMessage(err, 'Could not load subject.'));
      } finally {
        setLoading(false);
        setRetrying(false);
      }
    },
    [slug],
  );

  const loadMcqs = useCallback(async () => {
    if (!slug) return;
    setMcqsLoading(true);
    setMcqsError('');
    try {
      const data = await mcqsApi.list({
        subject: slug,
        difficulty: difficultyFilter,
        search: searchQuery,
        limit: 50,
      });
      setMcqs(data?.items || []);
    } catch (err) {
      setMcqsError(getApiErrorMessage(err, 'Could not load MCQs.'));
    } finally {
      setMcqsLoading(false);
    }
  }, [slug, difficultyFilter, searchQuery]);

  const loadHistory = useCallback(async () => {
    if (!slug) return;
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const data = await quizzesApi.listAttempts({ subject: slug, limit: 20 });
      setAttempts(data?.items || []);
      setSummary(data?.summary || { totalAttempts: 0, averagePercentage: 0, bestPercentage: 0 });
    } catch (err) {
      setHistoryError(getApiErrorMessage(err, 'Could not load quiz history.'));
    } finally {
      setHistoryLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadSubject(false);
  }, [loadSubject]);

  useEffect(() => {
    loadMcqs();
  }, [loadMcqs]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // Track elapsed seconds while taking an active quiz.
  useEffect(() => {
    if (activeTab !== 'quiz' || quizResult || mcqs.length === 0) return undefined;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeTab, quizResult, mcqs.length]);

  async function handleCheckPractice(mcqId) {
    const selectedOptionIndex = practiceChoices[mcqId];
    if (selectedOptionIndex === undefined) return;
    setPracticeError('');
    setCheckingId(mcqId);
    try {
      const res = await mcqsApi.checkAnswer(mcqId, selectedOptionIndex);
      setPracticeResults((prev) => ({ ...prev, [mcqId]: res }));
    } catch (err) {
      setPracticeError(getApiErrorMessage(err, 'Could not validate answer.'));
    } finally {
      setCheckingId(null);
    }
  }

  async function handleSubmitQuiz() {
    if (mcqs.length === 0) return;
    const unanswered = mcqs.filter((m) => quizAnswers[m.id] === undefined);
    if (unanswered.length > 0) {
      setQuizError(`Please answer all ${mcqs.length} questions before submitting (${unanswered.length} remaining).`);
      return;
    }

    setQuizError('');
    setQuizSubmitting(true);
    try {
      const answers = mcqs.map((m) => ({
        mcqId: m.id,
        selectedOptionIndex: quizAnswers[m.id],
      }));
      const attempt = await quizzesApi.submitAttempt({
        subject: slug,
        answers,
        timeSpentSeconds: elapsedSeconds,
      });
      setQuizResult(attempt);
      loadHistory();
    } catch (err) {
      setQuizError(getApiErrorMessage(err, 'Could not submit quiz attempt.'));
    } finally {
      setQuizSubmitting(false);
    }
  }

  function handleRetakeQuiz() {
    setQuizAnswers({});
    setQuizResult(null);
    setQuizError('');
    setElapsedSeconds(0);
  }

  async function handleReviewAttempt(attemptId) {
    setReviewLoading(true);
    setHistoryError('');
    try {
      const detail = await quizzesApi.getAttempt(attemptId);
      setReviewAttempt(detail);
    } catch (err) {
      setHistoryError(getApiErrorMessage(err, 'Could not load quiz attempt details.'));
    } finally {
      setReviewLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4" aria-label="Loading subject">
        <Skeleton className="h-8 w-40" />
        <Card>
          <CardContent className="space-y-3 py-6">
            <Skeleton className="h-6 w-56" />
            <Skeleton className="h-4 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (notFound) {
    return (
      <Card>
        <CardContent>
          <EmptyState
            icon={BookOpen}
            title="Subject not found"
            description="This Core CS subject does not exist."
            action={
              <Button variant="secondary" to="/subjects">
                Back to subjects
              </Button>
            }
          />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent>
          <ErrorState
            title="Could not load subject"
            description={error}
            onRetry={() => loadSubject(true)}
            retrying={retrying}
          />
        </CardContent>
      </Card>
    );
  }

  const answeredCount = mcqs.filter((m) => quizAnswers[m.id] !== undefined).length;

  return (
    <div className="space-y-6">
      <div>
        <Button variant="ghost" size="sm" to="/subjects">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Core CS subjects
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{subject.name}</h1>
              <CardDescription className="mt-1">
                {subject.description || 'Core computer science concepts and MCQ quizzes.'}
              </CardDescription>
            </div>
            <Badge tone="primary" size="sm">
              {subject.mcqCount} {subject.mcqCount === 1 ? 'MCQ' : 'MCQs'}
            </Badge>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              size="sm"
              variant={activeTab === 'practice' ? 'primary' : 'ghost'}
              onClick={() => setActiveTab('practice')}
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" /> Practice MCQs
            </Button>
            <Button
              size="sm"
              variant={activeTab === 'quiz' ? 'primary' : 'ghost'}
              onClick={() => {
                setActiveTab('quiz');
                if (!quizResult && answeredCount === 0) setElapsedSeconds(0);
              }}
            >
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" /> Take Quiz
            </Button>
            <Button
              size="sm"
              variant={activeTab === 'history' ? 'primary' : 'ghost'}
              onClick={() => setActiveTab('history')}
            >
              <History className="h-4 w-4" aria-hidden="true" /> Quiz History ({summary.totalAttempts})
            </Button>
          </div>
        </CardHeader>
      </Card>

      {activeTab !== 'history' && (
        <Card>
          <CardContent className="py-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearchQuery(searchDraft.trim());
              }}
              className="grid gap-3 sm:grid-cols-3"
            >
              <Input
                aria-label="Search MCQs"
                placeholder="Search questions…"
                type="search"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
              />
              <Select
                aria-label="Filter MCQs by difficulty"
                value={difficultyFilter}
                onChange={(e) => {
                  setDifficultyFilter(e.target.value);
                  handleRetakeQuiz();
                }}
              >
                <option value="">All difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </Select>
              <div className="flex gap-2">
                <Button type="submit" fullWidth>
                  <Search className="h-4 w-4" aria-hidden="true" /> Search
                </Button>
                {(difficultyFilter || searchQuery) && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setDifficultyFilter('');
                      setSearchDraft('');
                      setSearchQuery('');
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === 'practice' && (
        <>
          {practiceError && <Alert tone="error">{practiceError}</Alert>}
          {mcqsLoading ? (
            <Card>
              <CardContent className="space-y-3 py-6">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </CardContent>
            </Card>
          ) : mcqsError ? (
            <Card>
              <CardContent>
                <ErrorState title="Could not load MCQs" description={mcqsError} onRetry={loadMcqs} />
              </CardContent>
            </Card>
          ) : mcqs.length === 0 ? (
            <Card>
              <CardContent>
                <EmptyState
                  icon={BookOpen}
                  title="No MCQs found"
                  description={
                    difficultyFilter || searchQuery
                      ? 'Try clearing your difficulty or search filter.'
                      : 'MCQs for this subject have not been published yet.'
                  }
                />
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {mcqs.map((mcq, idx) => {
                const chosen = practiceChoices[mcq.id];
                const result = practiceResults[mcq.id];
                return (
                  <Card key={mcq.id}>
                    <CardHeader>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <CardTitle className="text-base">
                          {idx + 1}. {mcq.question}
                        </CardTitle>
                        <div className="flex items-center gap-2">
                          {mcq.topic?.name && (
                            <Badge tone="gray" size="sm">
                              {mcq.topic.name}
                            </Badge>
                          )}
                          {mcq.difficulty && (
                            <Badge tone={mcq.difficulty} size="sm">
                              {mcq.difficulty}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        {mcq.options.map((option, optIdx) => {
                          const isSelected = chosen === optIdx;
                          let style =
                            'border-slate-200 hover:border-brand-500 dark:border-slate-800 dark:hover:border-brand-400';
                          if (result) {
                            if (optIdx === result.correctOptionIndex) {
                              style =
                                'border-emerald-300 bg-success-50 text-success-700 dark:border-success-500/40 dark:bg-success-500/15 dark:text-emerald-300';
                            } else if (isSelected && !result.isCorrect) {
                              style =
                                'border-red-300 bg-danger-50 text-danger-700 dark:border-danger-500/40 dark:bg-danger-500/15 dark:text-red-300';
                            }
                          } else if (isSelected) {
                            style = 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-600/15';
                          }

                          return (
                            <button
                              key={optIdx}
                              type="button"
                              disabled={Boolean(result)}
                              onClick={() => setPracticeChoices((prev) => ({ ...prev, [mcq.id]: optIdx }))}
                              className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${style}`}
                            >
                              <span>
                                <span className="font-semibold">{OPTION_LETTERS[optIdx]}.</span> {option}
                              </span>
                              {result && optIdx === result.correctOptionIndex && (
                                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                              )}
                              {result && isSelected && !result.isCorrect && (
                                <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        {!result ? (
                          <Button
                            size="sm"
                            disabled={chosen === undefined}
                            loading={checkingId === mcq.id}
                            onClick={() => handleCheckPractice(mcq.id)}
                          >
                            Check Answer
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setPracticeResults((prev) => {
                                const next = { ...prev };
                                delete next[mcq.id];
                                return next;
                              });
                              setPracticeChoices((prev) => {
                                const next = { ...prev };
                                delete next[mcq.id];
                                return next;
                              });
                            }}
                          >
                            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Try again
                          </Button>
                        )}
                      </div>

                      {result && (
                        <Alert tone={result.isCorrect ? 'success' : 'error'} title={result.isCorrect ? 'Correct!' : 'Incorrect'}>
                          {result.explanation || `Correct answer: Option ${OPTION_LETTERS[result.correctOptionIndex]}.`}
                        </Alert>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {activeTab === 'quiz' && (
        <>
          {mcqsLoading ? (
            <Card>
              <CardContent className="space-y-3 py-6">
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-24 w-full" />
              </CardContent>
            </Card>
          ) : mcqs.length === 0 ? (
            <Card>
              <CardContent>
                <EmptyState
                  icon={ClipboardCheck}
                  title="No MCQs available for a quiz"
                  description="Add or filter MCQs in this subject to start a quiz."
                />
              </CardContent>
            </Card>
          ) : quizResult ? (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle>Quiz Results</CardTitle>
                    <CardDescription>
                      Completed in {formatDurationSeconds(quizResult.timeSpentSeconds)}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={getScoreTone(quizResult.percentage)}>
                      {quizResult.score} / {quizResult.totalQuestions} ({quizResult.percentage}%)
                    </Badge>
                    <Button size="sm" variant="secondary" onClick={handleRetakeQuiz}>
                      <RotateCcw className="h-4 w-4" aria-hidden="true" /> Retake Quiz
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <AttemptReviewList questions={quizResult.questions} />
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              <Card>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <span className="font-medium">
                    Answered {answeredCount} of {mcqs.length} questions
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Elapsed: {formatDurationSeconds(elapsedSeconds)}
                  </span>
                </CardContent>
              </Card>

              {quizError && <Alert tone="error">{quizError}</Alert>}

              {mcqs.map((mcq, idx) => {
                const chosen = quizAnswers[mcq.id];
                return (
                  <Card key={mcq.id}>
                    <CardHeader>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <CardTitle className="text-base">
                          {idx + 1}. {mcq.question}
                        </CardTitle>
                        {mcq.difficulty && (
                          <Badge tone={mcq.difficulty} size="sm">
                            {mcq.difficulty}
                          </Badge>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {mcq.options.map((option, optIdx) => {
                        const isSelected = chosen === optIdx;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() => setQuizAnswers((prev) => ({ ...prev, [mcq.id]: optIdx }))}
                            className={`flex w-full items-center rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${
                              isSelected
                                ? 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-600/15'
                                : 'border-slate-200 hover:border-brand-500 dark:border-slate-800 dark:hover:border-brand-400'
                            }`}
                          >
                            <span>
                              <span className="font-semibold">{OPTION_LETTERS[optIdx]}.</span> {option}
                            </span>
                          </button>
                        );
                      })}
                    </CardContent>
                  </Card>
                );
              })}

              <div className="flex justify-end">
                <Button onClick={handleSubmitQuiz} loading={quizSubmitting}>
                  Submit Quiz ({answeredCount}/{mcqs.length})
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {activeTab === 'history' && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Quiz History</CardTitle>
                <CardDescription>Your past quiz attempts for {subject.name}</CardDescription>
              </div>
              {summary.totalAttempts > 0 && (
                <div className="flex flex-wrap gap-2">
                  <Badge tone="gray" size="sm">
                    Avg: {summary.averagePercentage}%
                  </Badge>
                  <Badge tone="success" size="sm">
                    Best: {summary.bestPercentage}%
                  </Badge>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {historyError && (
              <div className="mb-4">
                <Alert tone="error">{historyError}</Alert>
              </div>
            )}
            {historyLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : attempts.length === 0 ? (
              <EmptyState
                icon={History}
                title="No quiz attempts yet"
                description="Switch to Take Quiz to record your first scored attempt."
                action={
                  <Button size="sm" variant="secondary" onClick={() => setActiveTab('quiz')}>
                    Start Quiz
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {attempts.map((attempt) => (
                  <li key={attempt.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={getScoreTone(attempt.percentage)} size="sm">
                          {attempt.score} / {attempt.totalQuestions} ({attempt.percentage}%)
                        </Badge>
                        {attempt.timeSpentSeconds !== null && (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {formatDurationSeconds(attempt.timeSpentSeconds)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatShortDate(attempt.completedAt)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={reviewLoading}
                      onClick={() => handleReviewAttempt(attempt.id)}
                    >
                      Review
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      <Modal
        open={Boolean(reviewAttempt)}
        onClose={() => setReviewAttempt(null)}
        title={reviewAttempt ? `Quiz Review (${reviewAttempt.score}/${reviewAttempt.totalQuestions})` : 'Quiz Review'}
        description={
          reviewAttempt
            ? `${reviewAttempt.percentage}% · ${formatShortDate(reviewAttempt.completedAt)}`
            : undefined
        }
        footer={
          <Button variant="secondary" onClick={() => setReviewAttempt(null)}>
            Close
          </Button>
        }
      >
        {reviewAttempt && <AttemptReviewList questions={reviewAttempt.questions} />}
      </Modal>
    </div>
  );
}
