import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bookmarksApi } from '../src/api/bookmarks.js';

test('bookmarksApi exposes list, add, remove, and removeByQuestion methods', () => {
  assert.equal(typeof bookmarksApi.list, 'function');
  assert.equal(typeof bookmarksApi.add, 'function');
  assert.equal(typeof bookmarksApi.remove, 'function');
  assert.equal(typeof bookmarksApi.removeByQuestion, 'function');
});
