export const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export function formatDurationSeconds(seconds) {
  if (seconds === null || seconds === undefined || Number.isNaN(Number(seconds))) return '—';
  const total = Math.max(0, Math.round(Number(seconds)));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

export function getScoreTone(percentage) {
  const pct = Number(percentage) || 0;
  if (pct >= 75) return 'success';
  if (pct >= 40) return 'warning';
  return 'danger';
}
