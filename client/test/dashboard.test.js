import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampPercentage, formatShortDate, getActivityDisplay } from '../src/utils/dashboard.js';
import { dashboardApi } from '../src/api/dashboard.js';

test('getActivityDisplay maps activity types to labels and tones', () => {
  assert.deepEqual(getActivityDisplay({ type: 'solved' }), { label: 'Solved problem', tone: 'success' });
  assert.deepEqual(getActivityDisplay({ type: 'bookmarked' }), { label: 'Bookmarked item', tone: 'primary' });
  assert.deepEqual(getActivityDisplay({ type: 'unknown' }), { label: 'Activity', tone: 'gray' });
});

test('clampPercentage bounds progress values between 0 and 100', () => {
  assert.equal(clampPercentage(-10), 0);
  assert.equal(clampPercentage(42.6), 43);
  assert.equal(clampPercentage(150), 100);
  assert.equal(clampPercentage('invalid'), 0);
});

test('formatShortDate handles invalid or missing dates safely', () => {
  assert.equal(formatShortDate(null), '—');
  assert.equal(formatShortDate('not-a-date'), '—');
  assert.notEqual(formatShortDate('2026-12-20T10:00:00Z'), '—');
});

test('dashboardApi exposes getDashboard and getActivities methods', () => {
  assert.equal(typeof dashboardApi.getDashboard, 'function');
  assert.equal(typeof dashboardApi.getActivities, 'function');
});
