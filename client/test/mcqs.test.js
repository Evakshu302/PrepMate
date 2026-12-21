import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mcqsApi, quizzesApi } from '../src/api/mcqs.js';
import { formatDurationSeconds, getScoreTone, OPTION_LETTERS } from '../src/utils/quiz.js';

test('quiz utils format durations and score tones cleanly', () => {
  assert.deepEqual(OPTION_LETTERS, ['A', 'B', 'C', 'D']);
  assert.equal(formatDurationSeconds(null), '—');
  assert.equal(formatDurationSeconds(42), '42s');
  assert.equal(formatDurationSeconds(125), '2m 5s');
  assert.equal(getScoreTone(80), 'success');
  assert.equal(getScoreTone(50), 'warning');
  assert.equal(getScoreTone(20), 'danger');
});

test('mcqsApi and quizzesApi expose expected Phase 9 methods', () => {
  assert.equal(typeof mcqsApi.list, 'function');
  assert.equal(typeof mcqsApi.getById, 'function');
  assert.equal(typeof mcqsApi.checkAnswer, 'function');
  assert.equal(typeof quizzesApi.submitAttempt, 'function');
  assert.equal(typeof quizzesApi.listAttempts, 'function');
  assert.equal(typeof quizzesApi.getAttempt, 'function');
});
