import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanQueryParams, topicsApi } from '../src/api/topics.js';
import { questionsApi } from '../src/api/questions.js';
import { subjectsApi } from '../src/api/subjects.js';

test('cleanQueryParams strips empty, null, and undefined filters', () => {
  assert.deepEqual(
    cleanQueryParams({ page: 1, topic: '', difficulty: 'easy', search: '   ', tag: null, company: undefined }),
    { page: 1, difficulty: 'easy' },
  );
});

test('Phase 7 API clients expose list and getBySlug methods', () => {
  assert.equal(typeof topicsApi.list, 'function');
  assert.equal(typeof topicsApi.getBySlug, 'function');
  assert.equal(typeof questionsApi.list, 'function');
  assert.equal(typeof questionsApi.getBySlug, 'function');
  assert.equal(typeof subjectsApi.list, 'function');
  assert.equal(typeof subjectsApi.getBySlug, 'function');
});
