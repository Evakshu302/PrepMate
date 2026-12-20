import { test } from 'node:test';
import assert from 'node:assert/strict';
import { executionApi } from '../src/api/execution.js';
import {
  CODE_TEMPLATES,
  DEFAULT_LANGUAGES,
  formatExecutionTime,
  formatMemoryKb,
  getVerdictDisplay,
} from '../src/utils/editor.js';

test('editor utils expose starter templates for cpp, java, and python', () => {
  assert.deepEqual(
    DEFAULT_LANGUAGES.map((l) => l.key),
    ['python', 'cpp', 'java'],
  );
  assert.ok(CODE_TEMPLATES.python.includes('def solve'));
  assert.ok(CODE_TEMPLATES.cpp.includes('int main'));
  assert.ok(CODE_TEMPLATES.java.includes('public class Main'));
});

test('verdict and execution metric formatters handle all statuses and nulls', () => {
  assert.deepEqual(getVerdictDisplay('accepted'), { label: 'Accepted', tone: 'success' });
  assert.deepEqual(getVerdictDisplay('compile-error'), { label: 'Compilation Error', tone: 'danger' });
  assert.deepEqual(getVerdictDisplay('time-limit-exceeded'), { label: 'Time Limit Exceeded', tone: 'warning' });
  assert.equal(formatExecutionTime(25), '25 ms');
  assert.equal(formatExecutionTime(null), '—');
  assert.equal(formatMemoryKb(512), '512 KB');
  assert.equal(formatMemoryKb(2048), '2.0 MB');
  assert.equal(formatMemoryKb(undefined), '—');
});

test('executionApi exposes language, run, submit, and submissions methods', () => {
  assert.equal(typeof executionApi.getLanguages, 'function');
  assert.equal(typeof executionApi.run, 'function');
  assert.equal(typeof executionApi.submit, 'function');
  assert.equal(typeof executionApi.listSubmissions, 'function');
  assert.equal(typeof executionApi.getSubmission, 'function');
});
