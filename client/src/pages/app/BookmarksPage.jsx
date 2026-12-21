import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Search, Trash2 } from 'lucide-react';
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
import { formatShortDate } from '../../utils/dashboard';

const STATUS_BADGE = {
  solved: { label: 'Solved', tone: 'success' },
  attempted: { label: 'Attempted', tone: 'warning' },
};

function BookmarksSkeleton() {
  return (
    <div className="space-y-3" aria-label="Loading bookmarks">
      {Array.from({ length: 4 }).map((_, index) => (
        <Card key={index}>
          <CardContent className="flex items-center justify-between gap-4 py-4">
            <div className="space-y-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-3.5 w-36" />
            </div>
            <Skeleton className="h-8 w-24" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function BookmarksPage() {
  const [searchDraft, setSearchDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [page, setPage] = useState(1);

  const [bookmarks, setBookmarks] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, hasNextPage: false, hasPrevPage: false });
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [removingId, setRemovingId] = useState(null);

  const loadBookmarks = useCallback(
    async (isRetry = false) => {
      if (isRetry) setRetrying(true);
      else setLoading(true);
      setError('');
      try {
        const result = await bookmarksApi.list({
          page,
          limit: 12,
          difficulty: difficultyFilter,
          search: searchQuery,
        });
        setBookmarks(result?.items || []);
        setPagination(
          result?.pagination || { page: 1, totalPages: 1, total: 0, hasNextPage: false, hasPrevPage: false },
        );
      } catch (err) {
        setError(getApiErrorMessage(err, 'Could not load your saved questions.'));
      } finally {
        setLoading(false);
        setRetrying(false);
      }
    },
    [page, difficultyFilter, searchQuery],
  );

  useEffect(() => {
    loadBookmarks(false);
  }, [loadBookmarks]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    setPage(1);
    setSearchQuery(searchDraft.trim());
  }

  function clearFilters() {
    setSearchDraft('');
    setSearchQuery('');
    setDifficultyFilter('');
    setPage(1);
  }

  async function handleRemove(bookmarkId) {
    setActionError('');
    setRemovingId(bookmarkId);
    try {
      await bookmarksApi.remove(bookmarkId);
      setBookmarks((prev) => prev.filter((item) => item.id !== bookmarkId));
      setPagination((prev) => ({
        ...prev,
        total: Math.max(0, (prev.total || 0) - 1),
      }));
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not remove bookmark.'));
    } finally {
      setRemovingId(null);
    }
  }

  const hasActiveFilters = Boolean(searchQuery || difficultyFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Saved Questions</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Quickly revisit DSA questions you bookmarked for revision.
          </p>
        </div>
        {!loading && !error && (
          <Badge tone="primary" size="sm">
            {pagination.total} {pagination.total === 1 ? 'saved' : 'saved'}
          </Badge>
        )}
      </div>

      <Card>
        <CardContent className="py-4">
          <form onSubmit={handleSearchSubmit} className="grid gap-3 sm:grid-cols-3">
            <Input
              aria-label="Search saved questions"
              placeholder="Search title, tag, or company…"
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
            />
            <Select
              aria-label="Filter saved questions by difficulty"
              value={difficultyFilter}
              onChange={(e) => {
                setDifficultyFilter(e.target.value);
                setPage(1);
              }}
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

      {actionError && <Alert tone="error">{actionError}</Alert>}

      {loading ? (
        <BookmarksSkeleton />
      ) : error ? (
        <Card>
          <CardContent>
            <ErrorState
              title="Could not load bookmarks"
              description={error}
              onRetry={() => loadBookmarks(true)}
              retrying={retrying}
            />
          </CardContent>
        </Card>
      ) : bookmarks.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={Bookmark}
              title={hasActiveFilters ? 'No matching saved questions' : 'No saved questions yet'}
              description={
                hasActiveFilters
                  ? 'Try adjusting your difficulty or search filter.'
                  : 'Bookmark questions from the DSA Question Bank to keep a revision list here.'
              }
              action={
                hasActiveFilters ? (
                  <Button variant="secondary" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : (
                  <Button variant="secondary" size="sm" to="/dsa">
                    Browse DSA questions
                  </Button>
                )
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {bookmarks.map((item) => {
            const q = item.question;
            const statusInfo = q?.userStatus ? STATUS_BADGE[q.userStatus] : null;
            return (
              <Card key={item.id} className="transition-shadow hover:shadow-popover">
                <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/dsa/${q.slug}`}
                        className="text-base font-semibold text-slate-900 hover:text-brand-600 dark:text-slate-100 dark:hover:text-brand-400"
                      >
                        {q.title}
                      </Link>
                      {statusInfo && (
                        <Badge tone={statusInfo.tone} size="sm">
                          {statusInfo.label}
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      {q.topic?.name && (
                        <Badge tone="gray" size="sm">
                          {q.topic.name}
                        </Badge>
                      )}
                      <span>Saved {formatShortDate(item.createdAt)}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone={q.difficulty} size="sm">
                      {q.difficulty}
                    </Badge>
                    <Button size="sm" variant="secondary" to={`/dsa/${q.slug}`}>
                      Solve
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove ${q.title} from bookmarks`}
                      loading={removingId === item.id}
                      onClick={() => handleRemove(item.id)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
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
        </div>
      )}
    </div>
  );
}
