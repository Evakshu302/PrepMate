const ACTIVITY_LABELS = {
  solved: 'Solved problem',
  bookmarked: 'Bookmarked item',
  'roadmap-completed': 'Completed roadmap',
  'mock-completed': 'Completed mock interview',
  'badge-earned': 'Earned badge',
};

const ACTIVITY_TONES = {
  solved: 'success',
  bookmarked: 'primary',
  'roadmap-completed': 'success',
  'mock-completed': 'primary',
  'badge-earned': 'warning',
};

export function getActivityDisplay(activity) {
  const type = activity?.type || 'activity';
  return {
    label: ACTIVITY_LABELS[type] || 'Activity',
    tone: ACTIVITY_TONES[type] || 'gray',
  };
}

export function formatShortDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function clampPercentage(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(100, Math.max(0, Math.round(num)));
}
