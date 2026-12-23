import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCommaSeparatedList,
  getModerationTogglePayload,
  parseCommaSeparatedList,
  parseLineSeparatedList,
} from '../src/utils/admin.js';
import { adminApi } from '../src/api/admin.js';
import { companiesApi } from '../src/api/companies.js';
import { experiencesApi } from '../src/api/experiences.js';
import { topicsApi } from '../src/api/topics.js';
import { subjectsApi } from '../src/api/subjects.js';
import { questionsApi } from '../src/api/questions.js';
import { mcqsApi } from '../src/api/mcqs.js';

test('admin comma and line parsing helpers normalize input arrays cleanly', () => {
  assert.deepEqual(parseCommaSeparatedList(' Google, Amazon , , Meta '), ['Google', 'Amazon', 'Meta']);
  assert.deepEqual(parseCommaSeparatedList(''), []);
  assert.equal(formatCommaSeparatedList(['Google', 'Meta']), 'Google, Meta');
  assert.equal(formatCommaSeparatedList([]), '');
  assert.deepEqual(parseLineSeparatedList('Hint 1\n\n  Hint 2 \r\n'), ['Hint 1', 'Hint 2']);
});

test('getModerationTogglePayload generates expected moderation payloads', () => {
  assert.deepEqual(getModerationTogglePayload('question', false), { isActive: true });
  assert.deepEqual(getModerationTogglePayload('mcq', true), { isActive: false });
  assert.deepEqual(getModerationTogglePayload('experience', false), { status: 'approved' });
  assert.deepEqual(getModerationTogglePayload('experience', true), { status: 'rejected' });
});

test('admin, companies, experiences, and content CRUD API clients expose expected methods', () => {
  for (const method of [
    'getStats',
    'listUsers',
    'getUser',
    'updateUser',
    'deactivateUser',
    'activateUser',
    'listExperiences',
    'moderateExperience',
    'getModerationQueue',
    'moderateContent',
  ]) {
    assert.equal(typeof adminApi[method], 'function');
  }

  for (const client of [companiesApi, topicsApi, subjectsApi, questionsApi, mcqsApi]) {
    assert.equal(typeof client.list, 'function');
    assert.equal(typeof client.create, 'function');
    assert.equal(typeof client.update, 'function');
    assert.equal(typeof client.remove, 'function');
  }

  assert.equal(typeof experiencesApi.list, 'function');
  assert.equal(typeof experiencesApi.create, 'function');
  assert.equal(typeof experiencesApi.remove, 'function');
});
