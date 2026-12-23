export const EXPERIENCE_STATUS_LABELS = {
  pending: 'Pending review',
  approved: 'Approved',
  rejected: 'Rejected',
};

export const EXPERIENCE_STATUS_TONES = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

export const USER_ROLE_LABELS = {
  admin: 'Admin',
  student: 'Student',
};

export const USER_ROLE_TONES = {
  admin: 'primary',
  student: 'gray',
};

export function parseCommaSeparatedList(raw) {
  if (typeof raw !== 'string') return [];
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function formatCommaSeparatedList(list) {
  if (!Array.isArray(list) || list.length === 0) return '';
  return list.join(', ');
}

export function parseLineSeparatedList(raw) {
  if (typeof raw !== 'string') return [];
  return raw
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function getModerationTogglePayload(entityType, currentFlag) {
  const nextValue = !currentFlag;
  if (entityType === 'experience') {
    return { status: nextValue ? 'approved' : 'rejected' };
  }
  return { isActive: nextValue };
}
