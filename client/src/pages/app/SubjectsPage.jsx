import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, History, Search } from 'lucide-react';
import { subjectsApi } from '../../api/subjects';
import { quizzesApi } from '../../api/mcqs';
import { getApiErrorMessage } from '../../api/auth';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import Skeleton from '../../components/common/Skeleton';
import { formatShortDate } from '../../utils/dashboard';
import { formatDurationSeconds, getScoreTone } from '../../utils/quiz';

function SubjectsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading subjects">
      {Array.from({ length: 6 }).map((_, idx) => (
        <Card key={idx}>
          <CardContent className="space-y-3 py-5">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function SubjectsPage() {
  const [searchDraft, setSearchDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');

  const [recentAttempts, setRecentAttempts] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  const loadSubjects = useCallback(
    async (isRetry = false) => {
      if (isRetry) setRetrying(true);
      else setLoading(true);
      setError('');
      try {
        const result = await subjectsApi.list({ limit: 50, search: searchQuery });
        setSubjects(result?.items || []);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Could not load Core CS subjects.'));
      } finally {
        setLoading(false);
        setRetrying(false);
      }
    },
    [searchQuery],
  );

  useEffect(() => {
    loadSubjects(false);
  }, [loadSubjects]);

  useEffect(() => {
    let cancelled = false;
    quizzesApi
      .listAttempts({ limit: 5 })
      .then((res) => {
        if (!cancelled) setRecentAttempts(res?.items || []);
      })
      .catch(() => {
        // Recent quiz history section falls back quietly if empty/unavailable.
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function handleSearchSubmit(event) {
    event.preventDefault();
    setSearchQuery(searchDraft.trim());
  }

  function clearSearch() {
    setSearchDraft('');
    setSearchQuery('');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Core CS Preparation</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Practice MCQs and take scored quizzes across Operating Systems, DBMS, Networks, and more.
          </p>
        </div>
        {!loading && !error && (
          <Badge tone="primary" size="sm">
            {subjects.length} {subjects.length === 1 ? 'subject' : 'subjects'}
          </Badge>
        )}
      </div>

      <Card>
        <CardContent className="py-4">
          <form onSubmit={handleSearchSubmit} className="flex flex-wrap gap-2">
            <div className="min-w-[220px] flex-1">
              <Input
                aria-label="Search subjects"
                placeholder="Search subjects…"
                type="search"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
              />
            </div>
            <Button type="submit">
              <Search className="h-4 w-4" aria-hidden="true" /> Search
            </Button>
            {searchQuery && (
              <Button type="button" variant="secondary" onClick={clearSearch}>
                Clear
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <SubjectsSkeleton />
      ) : error ? (
        <Card>
          <CardContent>
            <ErrorState
              title="Could not load subjects"
              description={error}
              onRetry={() => loadSubjects(true)}
              retrying={retrying}
            />
          </CardContent>
        </Card>
      ) : subjects.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={BookOpen}
              title={searchQuery ? 'No matching subjects found' : 'No subjects available yet'}
              description={
                searchQuery
                  ? 'Try a different search term.'
                  : 'Core CS subjects will appear here once published.'
              }
              action={
                searchQuery ? (
                  <Button variant="secondary" size="sm" onClick={clearSearch}>
                    Clear search
                  </Button>
                ) : null
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subject) => (
            <Card key={subject.id} className="flex h-full flex-col justify-between transition-shadow hover:shadow-popover">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/subjects/${subject.slug}`}
                    className="hover:text-brand-600 dark:hover:text-brand-400"
                  >
                    <CardTitle>{subject.name}</CardTitle>
                  </Link>
                  <Badge tone="gray" size="sm">
                    {subject.mcqCount} {subject.mcqCount === 1 ? 'MCQ' : 'MCQs'}
                  </Badge>
                </div>
                <CardDescription>{subject.description || 'Core computer science subject'}</CardDescription>
              </CardHeader>
              <CardFooter>
                <Button size="sm" variant="secondary" fullWidth to={`/subjects/${subject.slug}`}>
                  Practice &amp; Quiz <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-slate-400" aria-hidden="true" />
            <div>
              <CardTitle>Recent Quiz History</CardTitle>
              <CardDescription>Your latest scored attempts across Core CS subjects</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {historyLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : recentAttempts.length === 0 ? (
            <EmptyState
              icon={History}
              title="No quiz attempts yet"
              description="Open a subject above and switch to Take Quiz to record your first attempt."
            />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentAttempts.map((attempt) => (
                <li key={attempt.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{attempt.subject?.name || 'Mixed Quiz'}</span>
                      <Badge tone={getScoreTone(attempt.percentage)} size="sm">
                        {attempt.score} / {attempt.totalQuestions} ({attempt.percentage}%)
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatShortDate(attempt.completedAt)}
                      {attempt.timeSpentSeconds !== null ? ` · ${formatDurationSeconds(attempt.timeSpentSeconds)}` : ''}
                    </p>
                  </div>
                  {attempt.subject?.slug && (
                    <Button size="sm" variant="ghost" to={`/subjects/${attempt.subject.slug}`}>
                      Open subject
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
