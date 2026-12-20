import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, History, Play, RotateCcw, Send, Terminal, XCircle } from 'lucide-react';
import { executionApi } from '../../api/execution';
import { getApiErrorMessage } from '../../api/auth';
import Alert from '../ui/Alert';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import Select from '../ui/Select';
import Textarea from '../ui/Textarea';
import EmptyState from '../common/EmptyState';
import Skeleton from '../common/Skeleton';
import {
  CODE_TEMPLATES,
  DEFAULT_LANGUAGES,
  formatExecutionTime,
  formatMemoryKb,
  getVerdictDisplay,
} from '../../utils/editor';
import { formatShortDate } from '../../utils/dashboard';

export default function CodeEditorPanel({ question, onAccepted }) {
  const [languages, setLanguages] = useState(DEFAULT_LANGUAGES);
  const [language, setLanguage] = useState('python');
  const [codeByLanguage, setCodeByLanguage] = useState(() => ({ ...CODE_TEMPLATES }));
  const [useCustomInput, setUseCustomInput] = useState(false);
  const [customInput, setCustomInput] = useState('');

  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [execError, setExecError] = useState('');
  const [execResult, setExecResult] = useState(null);

  const [submissions, setSubmissions] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');

  const code = codeByLanguage[language] ?? '';

  useEffect(() => {
    let cancelled = false;
    executionApi
      .getLanguages()
      .then((list) => {
        if (!cancelled && Array.isArray(list) && list.length > 0) {
          setLanguages(list);
        }
      })
      .catch(() => {
        // Fallback to DEFAULT_LANGUAGES if metadata fetch fails.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadHistory = useCallback(async () => {
    if (!question?.slug) return;
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const data = await executionApi.listSubmissions({ questionSlug: question.slug, limit: 10 });
      setSubmissions(data?.items || []);
    } catch (err) {
      setHistoryError(getApiErrorMessage(err, 'Could not load submission history.'));
    } finally {
      setHistoryLoading(false);
    }
  }, [question?.slug]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  function handleCodeChange(value) {
    setCodeByLanguage((prev) => ({ ...prev, [language]: value }));
  }

  function handleKeyDown(event) {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    const target = event.currentTarget;
    const start = target.selectionStart;
    const end = target.selectionEnd;
    const nextValue = `${code.slice(0, start)}  ${code.slice(end)}`;
    handleCodeChange(nextValue);
    window.requestAnimationFrame(() => {
      target.selectionStart = start + 2;
      target.selectionEnd = start + 2;
    });
  }

  function handleResetCode() {
    setCodeByLanguage((prev) => ({ ...prev, [language]: CODE_TEMPLATES[language] || '' }));
    setExecError('');
  }

  async function handleRun() {
    if (!code.trim()) {
      setExecError('Please enter code before running.');
      return;
    }
    setExecError('');
    setRunning(true);
    try {
      const result = await executionApi.run({
        questionId: question.id,
        language,
        code,
        ...(useCustomInput ? { customInput } : {}),
      });
      setExecResult(result);
    } catch (err) {
      setExecError(getApiErrorMessage(err, 'Code execution failed. Please try again.'));
    } finally {
      setRunning(false);
    }
  }

  async function handleSubmit() {
    if (!code.trim()) {
      setExecError('Please enter code before submitting.');
      return;
    }
    setExecError('');
    setSubmitting(true);
    try {
      const result = await executionApi.submit({
        questionId: question.id,
        language,
        code,
      });
      setExecResult(result);
      if (result.status === 'accepted') onAccepted?.();
      loadHistory();
    } catch (err) {
      setExecError(getApiErrorMessage(err, 'Submission failed. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  function handleLoadSubmission(item) {
    if (item.language && item.code) {
      setLanguage(item.language);
      setCodeByLanguage((prev) => ({ ...prev, [item.language]: item.code }));
      setExecError('');
    }
  }

  const verdict = execResult ? getVerdictDisplay(execResult.status) : null;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Terminal className="h-5 w-5 text-brand-600 dark:text-brand-400" aria-hidden="true" />
              <div>
                <CardTitle>Code Editor</CardTitle>
                <CardDescription>Write your solution and test with Run or Submit</CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-44">
                <Select
                  aria-label="Select programming language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  {languages.map((lang) => (
                    <option key={lang.key} value={lang.key}>
                      {lang.label}
                    </option>
                  ))}
                </Select>
              </div>
              <Button variant="ghost" size="sm" onClick={handleResetCode} title="Reset to starter template">
                <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <textarea
            aria-label="Source code editor"
            spellCheck={false}
            rows={16}
            value={code}
            onChange={(e) => handleCodeChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Write your code here..."
            className="block w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-900 shadow-inner focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 sm:text-sm"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={useCustomInput}
                onChange={(e) => setUseCustomInput(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              Test with custom input
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                onClick={handleRun}
                loading={running}
                disabled={running || submitting}
              >
                <Play className="h-4 w-4" aria-hidden="true" /> Run
              </Button>
              <Button
                onClick={handleSubmit}
                loading={submitting}
                disabled={running || submitting}
              >
                <Send className="h-4 w-4" aria-hidden="true" /> Submit
              </Button>
            </div>
          </div>

          {useCustomInput && (
            <Textarea
              label="Custom stdin"
              rows={3}
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="Enter custom input for Run..."
              className="font-mono text-xs"
            />
          )}

          {execError && <Alert tone="error">{execError}</Alert>}

          {execResult && (
            <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={verdict.tone}>{verdict.label}</Badge>
                  <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {execResult.mode === 'submit' ? 'Submission' : execResult.isCustomInput ? 'Custom Run' : 'Sample Run'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  {!execResult.isCustomInput && (
                    <span>
                      Passed: {execResult.testCasesPassed}/{execResult.totalTestCases}
                    </span>
                  )}
                  <span>Time: {formatExecutionTime(execResult.executionTime)}</span>
                  <span>Memory: {formatMemoryKb(execResult.memoryUsed)}</span>
                </div>
              </div>

              {execResult.compileOutput && (
                <div>
                  <p className="mb-1 text-xs font-semibold text-danger-600 dark:text-red-400">Compilation Output</p>
                  <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-white p-3 font-mono text-xs text-danger-700 ring-1 ring-red-200 dark:bg-slate-900 dark:text-red-300 dark:ring-danger-500/30">
                    {execResult.compileOutput}
                  </pre>
                </div>
              )}

              {execResult.stderr && (
                <div>
                  <p className="mb-1 text-xs font-semibold text-danger-600 dark:text-red-400">Runtime Error (stderr)</p>
                  <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-white p-3 font-mono text-xs text-danger-700 ring-1 ring-red-200 dark:bg-slate-900 dark:text-red-300 dark:ring-danger-500/30">
                    {execResult.stderr}
                  </pre>
                </div>
              )}

              {execResult.results?.length > 0 && (
                <div className="space-y-2">
                  {execResult.results.map((tc) => (
                    <div
                      key={tc.index}
                      className="rounded-md bg-white p-3 text-xs ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          {tc.passed ? (
                            <CheckCircle2 className="h-4 w-4 text-success-600 dark:text-emerald-400" aria-hidden="true" />
                          ) : (
                            <XCircle className="h-4 w-4 text-danger-600 dark:text-red-400" aria-hidden="true" />
                          )}
                          {tc.isHidden
                            ? `Hidden test case #${tc.index + 1}`
                            : execResult.isCustomInput
                              ? 'Custom input'
                              : `Sample case #${tc.index + 1}`}
                        </span>
                        <Badge tone={getVerdictDisplay(tc.status).tone} size="sm">
                          {getVerdictDisplay(tc.status).label}
                        </Badge>
                      </div>

                      {!tc.isHidden && (
                        <div className="mt-2 space-y-1 font-mono text-xs text-slate-700 dark:text-slate-300">
                          <p>
                            <span className="font-semibold">Input:</span> {tc.input || '(empty)'}
                          </p>
                          {tc.expectedOutput !== undefined && (
                            <p>
                              <span className="font-semibold">Expected:</span> {tc.expectedOutput}
                            </p>
                          )}
                          <p>
                            <span className="font-semibold">Output:</span> {tc.stdout || '(empty)'}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-slate-400" aria-hidden="true" />
            <div>
              <CardTitle>Submission History</CardTitle>
              <CardDescription>Your recent submissions for this question</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {historyLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : historyError ? (
            <Alert tone="error">{historyError}</Alert>
          ) : submissions.length === 0 ? (
            <EmptyState
              icon={History}
              title="No submissions yet"
              description="Click Submit when you are ready to run your solution against all test cases."
            />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {submissions.map((item) => {
                const itemVerdict = getVerdictDisplay(item.status);
                return (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={itemVerdict.tone} size="sm">
                          {itemVerdict.label}
                        </Badge>
                        <Badge tone="gray" size="sm">
                          {item.language}
                        </Badge>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {item.testCasesPassed}/{item.totalTestCases} passed
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatShortDate(item.submittedAt)} · {formatExecutionTime(item.executionTime)} ·{' '}
                        {formatMemoryKb(item.memoryUsed)}
                      </p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => handleLoadSubmission(item)}>
                      Load code
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
