import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { subjectsApi } from '../../api/subjects';
import { getApiErrorMessage } from '../../api/auth';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import Skeleton from '../../components/common/Skeleton';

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
            Explore Operating Systems, DBMS, Computer Networks, and foundational CS subjects.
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
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {subjects.map((subject) => (
              <Card key={subject.id} className="h-full">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle>{subject.name}</CardTitle>
                    <Badge tone="gray" size="sm">
                      {subject.mcqCount} {subject.mcqCount === 1 ? 'MCQ' : 'MCQs'}
                    </Badge>
                  </div>
                  <CardDescription>{subject.description || 'Core computer science subject'}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
          <Alert tone="info">
            Interactive MCQ practice and detailed explanations for each subject arrive in Phase 9.
          </Alert>
        </>
      )}
    </div>
  );
}
