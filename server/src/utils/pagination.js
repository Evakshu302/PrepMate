export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parsePositiveInt(raw, fallback) {
  if (typeof raw !== 'string' && typeof raw !== 'number') return fallback;
  const parsed = Number.parseInt(String(raw), 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
}

export function parsePagination(
  query = {},
  {
    defaultLimit = 20,
    maxLimit = 100,
    allowedSortFields = ['createdAt'],
    defaultSort = '-createdAt',
  } = {},
) {
  const page = parsePositiveInt(query.page, 1);
  const requestedLimit = parsePositiveInt(query.limit, defaultLimit);
  const limit = Math.min(Math.max(requestedLimit, 1), maxLimit);
  const skip = (page - 1) * limit;

  let sort = defaultSort;
  if (typeof query.sort === 'string' && query.sort.trim()) {
    const allowed = new Set(allowedSortFields);
    const validParts = query.sort
      .split(',')
      .map((part) => part.trim())
      .filter((part) => {
        if (!part) return false;
        const field = part.startsWith('-') ? part.slice(1) : part;
        return allowed.has(field);
      });
    if (validParts.length) sort = validParts.join(' ');
  }

  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 100) : '';

  return { page, limit, skip, sort, search };
}

export function buildPaginationMeta({ page, limit, total }) {
  const safeTotal = Math.max(0, Number(total) || 0);
  const totalPages = Math.max(1, Math.ceil(safeTotal / limit));
  return {
    page,
    limit,
    total: safeTotal,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}
