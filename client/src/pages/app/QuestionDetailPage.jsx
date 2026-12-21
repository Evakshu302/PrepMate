import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, Code2, Lightbulb } from 'lucide-react';
import { questionsApi } from '../../api/questions';
import { bookmarksApi } from '../../api/bookmarks';
import { getApiErrorMessage } from '../../api/auth';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import Skeleton from '../../components/common/Skeleton';
import CodeEditorPanel from '../../components/editor/CodeEditorPanel';

export default function QuestionDetailPage() {
  const { slug } = useParams();
  const [question, setQuestion] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');
  const [showHints, setShowHints] = useState(false);
  const [showEditorial, setShowEditorial] = useState(false);
  const [togglingBookmark, setTogglingBookmark] = useState(false);
  const [bookmarkError, setBookmarkError] = useState('');

  const loadQuestion = useCallback(
    async (isRetry = false) => {
      if (!slug) return;
      if (isRetry) setRetrying(true);
      else setLoading(true);
      setError('');
      setNotFound(false);
      try {
        const result = await questionsApi.getBySlug(slug);
        setQuestion(result);
      } catch (err) {
        if (err?.response?.status === 404) {
          setNotFound(true);
        } else {
          setError(getApiErrorMessage(err, 'Could not load this question.'));
        }
      } finally {
        setLoading(false);
        setRetrying(false);
      }
    },
    [slug],
  );

  useEffect(() => {
    setShowHints(false);
    setShowEditorial(false);
    setBookmarkError('');
    loadQuestion(false);
  }, [loadQuestion]);

  async function handleToggleBookmark() {
    if (!question) return;
    setBookmarkError('');
    setTogglingBookmark(true);
    try {
      if (question.isBookmarked) {
        await bookmarksApi.removeByQuestion(question.id);
        setQuestion((prev) => (prev ? { ...prev, isBookmarked: false } : prev));
      } else {
        await bookmarksApi.add(question.id);
        setQuestion((prev) => (prev ? { ...prev, isBookmarked: true } : prev));
      }
    } catch (err) {
      const status = err?.response?.status;
      if (!question.isBookmarked && status === 409) {
        setQuestion((prev) => (prev ? { ...prev, isBookmarked: true } : prev));
      } else if (question.isBookmarked && status === 404) {
        setQuestion((prev) => (prev ? { ...prev, isBookmarked: false } : prev));
      } else {
        setBookmarkError(getApiErrorMessage(err, 'Could not update bookmark.'));
      }
    } finally {
      setTogglingBookmark(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4" aria-label="Loading question">
        <Skeleton className="h-8 w-36" />
        <Card>
          <CardContent className="space-y-4 py-6">
            <Skeleton className="h-7 w-2/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-32 w-full" />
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
            icon={Code2}
            title="Question not found"
            description="This problem does not exist or is not currently published."
            action={
              <Button variant="secondary" to="/dsa">
                Back to DSA questions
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
            title="Could not load question"
            description={error}
            onRetry={() => loadQuestion(true)}
            retrying={retrying}
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Button variant="ghost" size="sm" to="/dsa">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to DSA questions
        </Button>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-2">
                  <h1 className="text-2xl font-bold tracking-tight">{question.title}</h1>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={question.difficulty} size="sm">
                      {question.difficulty}
                    </Badge>
                    {question.topic?.name && (
                      <Badge tone="primary" size="sm">
                        {question.topic.name}
                      </Badge>
                    )}
                    {question.userStatus === 'solved' && (
                      <Badge tone="success" size="sm">
                        Solved
                      </Badge>
                    )}
                    {question.userStatus === 'attempted' && (
                      <Badge tone="warning" size="sm">
                        Attempted
                      </Badge>
                    )}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={togglingBookmark}
                  aria-pressed={Boolean(question.isBookmarked)}
                  onClick={handleToggleBookmark}
                >
                  <Bookmark
                    className={`h-4 w-4 ${question.isBookmarked ? 'fill-brand-600 text-brand-600 dark:fill-brand-400 dark:text-brand-400' : ''}`}
                    aria-hidden="true"
                  />
                  {question.isBookmarked ? 'Saved' : 'Save'}
                </Button>
              </div>
              {bookmarkError && (
                <div className="mt-3">
                  <Alert tone="error">{bookmarkError}</Alert>
                </div>
              )}
            </CardHeader>

            <CardContent className="space-y-6">
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {question.description}
              </div>

              {question.examples?.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-base font-semibold">Examples</h2>
                  {question.examples.map((example, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-800 dark:bg-slate-950"
                    >
                      <p className="font-mono text-xs text-slate-700 dark:text-slate-200">
                        <span className="font-semibold">Input:</span> {example.input}
                      </p>
                      <p className="mt-1 font-mono text-xs text-slate-700 dark:text-slate-200">
                        <span className="font-semibold">Output:</span> {example.output}
                      </p>
                      {example.explanation && (
                        <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                          <span className="font-semibold">Explanation:</span> {example.explanation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {question.constraints && (
                <div>
                  <h2 className="text-base font-semibold">Constraints</h2>
                  <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                    {question.constraints}
                  </pre>
                </div>
              )}

              {(question.tags?.length > 0 || question.companies?.length > 0) && (
                <div className="flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
                  {question.tags?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-slate-500 dark:text-slate-400">Tags:</span>
                      {question.tags.map((tag) => (
                        <Badge key={tag} tone="gray" size="sm">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                  {question.companies?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-slate-500 dark:text-slate-400">Companies:</span>
                      {question.companies.map((company) => (
                        <Badge key={company} tone="primary" size="sm">
                          {company}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {(question.hints?.length > 0 || question.editorial) && (
                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  {question.hints?.length > 0 && (
                    <Button variant="secondary" size="sm" onClick={() => setShowHints((prev) => !prev)}>
                      <Lightbulb className="h-4 w-4" aria-hidden="true" />
                      {showHints ? 'Hide hints' : `Show hints (${question.hints.length})`}
                    </Button>
                  )}
                  {question.editorial && (
                    <Button variant="secondary" size="sm" onClick={() => setShowEditorial((prev) => !prev)}>
                      {showEditorial ? 'Hide editorial' : 'Show editorial'}
                    </Button>
                  )}
                </div>
              )}

              {showHints && question.hints?.length > 0 && (
                <Card className="bg-slate-50 dark:bg-slate-950">
                  <CardHeader>
                    <CardTitle>Hints</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700 dark:text-slate-200">
                      {question.hints.map((hint, idx) => (
                        <li key={idx}>{hint}</li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              {showEditorial && question.editorial && (
                <Card className="bg-slate-50 dark:bg-slate-950">
                  <CardHeader>
                    <CardTitle>Editorial</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                      {question.editorial}
                    </div>
                  </CardContent>
                </Card>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="xl:col-span-7">
          <CodeEditorPanel
            question={question}
            onAccepted={() => setQuestion((prev) => (prev ? { ...prev, userStatus: 'solved' } : prev))}
          />
        </div>
      </div>
    </div>
  );
}
