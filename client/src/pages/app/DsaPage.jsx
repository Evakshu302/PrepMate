import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bookmark, Code2, Search } from 'lucide-react';
import { topicsApi } from '../../api/topics';
import { questionsApi } from '../../api/questions';
import { bookmarksApi } from '../../api/bookmarks';
import { getApiErrorMessage } from '../../api/auth';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import Skeleton from '../../components/common/Skeleton';

const STATUS_BADGE = {
  solved: { label: 'Solved', tone: 'success' },
  attempted: { label: 'Attempted', tone: 'warning' },
};

function QuestionListSkeleton() {
  return (
    <div className="space-y-3" aria-label="Loading questions">
      {Array.from({ length: 5 }).map((_, index) => (
        <Card key={index}>
          <CardContent className="flex items-center justify-between gap-4 py-4">
            <div className="space-y-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-3.5 w-32" />
            </div>
            <Skeleton className="h-8 w-20" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function DsaPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const topicFilter = searchParams.get('topic') || '';
  const difficultyFilter = searchParams.get('difficulty') || '';
  const searchQuery = searchParams.get('search') || '';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);

  const [searchDraft, setSearchDraft] = useState(searchQuery);
  const [topics, setTopics] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, hasNextPage: false, hasPrevPage: false });
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');
  const [bookmarkError, setBookmarkError] = useState('');
  const [togglingId, setTogglingId] = useState(null);

  useEffect(() => {
    setSearchDraft(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    let cancelled = false;
    topicsApi
      .list({ limit: 100 })
      .then((res) => {
        if (!cancelled) setTopics(res?.items || []);
      })
      .catch(() => {
        // Topics dropdown remains optional if topics fail independently.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadQuestions = useCallback(
    async (isRetry = false) => {
      if (isRetry) setRetrying(true);
      else setLoading(true);
      setError('');
      try {
        const result = await questionsApi.list({
          page,
          limit: 12,
          topic: topicFilter,
          difficulty: difficultyFilter,
          search: searchQuery,
        });
        setQuestions(result?.items || []);
        setPagination(
          result?.pagination || { page: 1, totalPages: 1, total: 0, hasNextPage: false, hasPrevPage: false },
        );
      } catch (err) {
        setError(getApiErrorMessage(err, 'Could not load DSA questions.'));
      } finally {
        setLoading(false);
        setRetrying(false);
      }
    },
    [page, topicFilter, difficultyFilter, searchQuery],
  );

  useEffect(() => {
    loadQuestions(false);
  }, [loadQuestions]);

  function updateFilter(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    updateFilter('search', searchDraft.trim());
  }

  function clearFilters() {
    setSearchDraft('');
    setSearchParams(new URLSearchParams());
  }

  async function handleToggleBookmark(question) {
    setBookmarkError('');
    setTogglingId(question.id);
    try {
      if (question.isBookmarked) {
        await bookmarksApi.removeByQuestion(question.id);
        setQuestions((prev) =>
          prev.map((q) => (q.id === question.id ? { ...q, isBookmarked: false } : q)),
        );
      } else {
        await bookmarksApi.add(question.id);
        setQuestions((prev) =>
          prev.map((q) => (q.id === question.id ? { ...q, isBookmarked: true } : q)),
        );
      }
    } catch (err) {
      const status = err?.response?.status;
      if (!question.isBookmarked && status === 409) {
        setQuestions((prev) => prev.map((q) => (q.id === question.id ? { ...q, isBookmarked: true } : q)));
      } else if (question.isBookmarked && status === 404) {
        setQuestions((prev) => prev.map((q) => (q.id === question.id ? { ...q, isBookmarked: false } : q)));
      } else {
        setBookmarkError(getApiErrorMessage(err, 'Could not update bookmark.'));
      }
    } finally {
      setTogglingId(null);
    }
  }

  const hasActiveFilters = Boolean(topicFilter || difficultyFilter || searchQuery);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">DSA Question Bank</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Browse, search, and filter problems by topic and difficulty.
          </p>
        </div>
        {!loading && !error && (
          <Badge tone="primary" size="sm">
            {pagination.total} {pagination.total === 1 ? 'question' : 'questions'}
          </Badge>
        )}
      </div>

      <Card>
        <CardContent className="py-4">
          <form onSubmit={handleSearchSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              aria-label="Search questions"
              placeholder="Search title, tag, or company…"
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
            />
            <Select
              aria-label="Filter by topic"
              value={topicFilter}
              onChange={(e) => updateFilter('topic', e.target.value)}
            >
              <option value="">All topics</option>
              {topics.map((topic) => (
                <option key={topic.id} value={topic.slug}>
                  {topic.name} ({topic.questionCount})
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filter by difficulty"
              value={difficultyFilter}
              onChange={(e) => updateFilter('difficulty', e.target.value)}
            >
              <option value="">All difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </Select>
            <div className="flex items-center gap-2">
              <Button type="submit" fullWidth>
                <Search className="h-4 w-4" aria-hidden="true" /> Search
              </Button>
              {hasActiveFilters && (
                <Button type="button" variant="secondary" onClick={clearFilters}>
                  Clear
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {bookmarkError && <Alert tone="error">{bookmarkError}</Alert>}

      {loading ? (
        <QuestionListSkeleton />
      ) : error ? (
        <Card>
          <CardContent>
            <ErrorState
              title="Could not load questions"
              description={error}
              onRetry={() => loadQuestions(true)}
              retrying={retrying}
            />
          </CardContent>
        </Card>
      ) : questions.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={Code2}
              title={hasActiveFilters ? 'No matching questions found' : 'No DSA questions published yet'}
              description={
                hasActiveFilters
                  ? 'Try adjusting your topic, difficulty, or search keywords.'
                  : 'Questions will appear here once added to the question bank.'
              }
              action={
                hasActiveFilters ? (
                  <Button variant="secondary" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : null
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {questions.map((question) => {
            const statusInfo = question.userStatus ? STATUS_BADGE[question.userStatus] : null;
            return (
              <Card key={question.id} className="transition-shadow hover:shadow-popover">
                <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/dsa/${question.slug}`}
                        className="text-base font-semibold text-slate-900 hover:text-brand-600 dark:text-slate-100 dark:hover:text-brand-400"
                      >
                        {question.title}
                      </Link>
                      {statusInfo && (
                        <Badge tone={statusInfo.tone} size="sm">
                          {statusInfo.label}
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      {question.topic?.name && (
                        <Badge tone="gray" size="sm">
                          {question.topic.name}
                        </Badge>
                      )}
                      {question.tags?.slice(0, 3).map((tag) => (
                        <span key={tag} className="rounded bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone={question.difficulty} size="sm">
                      {question.difficulty}
                    </Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={question.isBookmarked ? `Remove ${question.title} bookmark` : `Bookmark ${question.title}`}
                      aria-pressed={Boolean(question.isBookmarked)}
                      loading={togglingId === question.id}
                      onClick={() => handleToggleBookmark(question)}
                    >
                      <Bookmark
                        className={`h-4 w-4 ${question.isBookmarked ? 'fill-brand-600 text-brand-600 dark:fill-brand-400 dark:text-brand-400' : ''}`}
                        aria-hidden="true"
                      />
                    </Button>
                    <Button size="sm" variant="secondary" to={`/dsa/${question.slug}`}>
                      Solve
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Page {pagination.page} of {pagination.totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!pagination.hasPrevPage}
                  onClick={() => updateFilter('page', String(pagination.page - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!pagination.hasNextPage}
                  onClick={() => updateFilter('page', String(pagination.page + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
