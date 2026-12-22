import { clampPercentage } from './dashboard.js';

export const INTERVIEW_TYPE_LABELS = {
  dsa: 'DSA Coding',
  'core-cs': 'Core CS',
  mixed: 'Mixed Round',
  behavioral: 'Behavioral',
};

export const INTERVIEW_STATUS_LABELS = {
  scheduled: 'Scheduled',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const INTERVIEW_STATUS_TONES = {
  scheduled: 'primary',
  completed: 'success',
  cancelled: 'gray',
};

export const TASK_TYPE_LABELS = {
  topic: 'Topic',
  question: 'Problem',
  subject: 'Subject',
  mcq: 'MCQ',
};

export const TASK_TYPE_TONES = {
  topic: 'primary',
  question: 'warning',
  subject: 'success',
  mcq: 'gray',
};

export function parseCustomPromptsText(rawText) {
  if (typeof rawText !== 'string') return [];
  return rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 20)
    .map((prompt) => ({ prompt }));
}

export function formatRatingDisplay(rating) {
  if (rating === null || rating === undefined || Number.isNaN(Number(rating))) {
    return 'Not rated';
  }
  const num = Number(rating);
  return Number.isInteger(num) ? `${num} / 5` : `${num.toFixed(1)} / 5`;
}

export function getActivityLink(activity) {
  if (!activity || !activity.type) return null;
  if (activity.type === 'roadmap-completed') {
    return activity.slug ? `/roadmaps/${activity.slug}` : '/roadmaps';
  }
  if (activity.type === 'mock-completed') {
    return '/mock-interviews';
  }
  if ((activity.type === 'solved' || activity.type === 'bookmarked') && activity.slug) {
    return `/dsa/${activity.slug}`;
  }
  return null;
}

export function formatRoadmapProgressLabel(progress) {
  const completed = Math.max(0, Number(progress?.completedTasks) || 0);
  const total = Math.max(0, Number(progress?.totalTasks) || 0);
  const pct = clampPercentage(progress?.percentage);
  if (total === 0) return 'No tasks yet';
  return `${completed} / ${total} tasks (${pct}%)`;
}
