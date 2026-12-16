export function getSafeRedirectPath(rawFrom, fallback = '/dashboard') {
  if (typeof rawFrom === 'string' && rawFrom.startsWith('/') && !rawFrom.startsWith('//')) {
    return rawFrom;
  }
  return fallback;
}
