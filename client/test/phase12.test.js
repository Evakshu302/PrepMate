import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatRatingDisplay,
  formatRoadmapProgressLabel,
  getActivityLink,
  parseCustomPromptsText,
} from '../src/utils/phase12.js';

test('parseCustomPromptsText splits non-empty lines cleanly', () => {
  assert.deepEqual(parseCustomPromptsText('  Two Sum \n\n  Invert Tree\r\n'), [
    { prompt: 'Two Sum' },
    { prompt: 'Invert Tree' },
  ]);
  assert.deepEqual(parseCustomPromptsText(''), []);
  assert.deepEqual(parseCustomPromptsText(null), []);
});

test('formatRatingDisplay handles numeric ratings and missing values', () => {
  assert.equal(formatRatingDisplay(4), '4 / 5');
  assert.equal(formatRatingDisplay(4.25), '4.3 / 5');
  assert.equal(formatRatingDisplay(null), 'Not rated');
  assert.equal(formatRatingDisplay(undefined), 'Not rated');
});

test('getActivityLink resolves route per activity type', () => {
  assert.equal(getActivityLink({ type: 'solved', slug: 'two-sum' }), '/dsa/two-sum');
  assert.equal(getActivityLink({ type: 'bookmarked', slug: 'bfs-path' }), '/dsa/bfs-path');
  assert.equal(getActivityLink({ type: 'roadmap-completed', slug: 'dsa-sprint' }), '/roadmaps/dsa-sprint');
  assert.equal(getActivityLink({ type: 'roadmap-completed' }), '/roadmaps');
  assert.equal(getActivityLink({ type: 'mock-completed' }), '/mock-interviews');
  assert.equal(getActivityLink({ type: 'badge-earned' }), null);
});

test('formatRoadmapProgressLabel summarizes task counts and clamped percentage', () => {
  assert.equal(formatRoadmapProgressLabel({ completedTasks: 0, totalTasks: 0, percentage: 0 }), 'No tasks yet');
  assert.equal(
    formatRoadmapProgressLabel({ completedTasks: 3, totalTasks: 6, percentage: 50 }),
    '3 / 6 tasks (50%)',
  );
  assert.equal(
    formatRoadmapProgressLabel({ completedTasks: 5, totalTasks: 5, percentage: 120 }),
    '5 / 5 tasks (100%)',
  );
});
