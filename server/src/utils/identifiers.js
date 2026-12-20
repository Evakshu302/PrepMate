import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';

export function toSlug(value) {
  if (typeof value !== 'string') return '';
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function isValidSlug(value) {
  return typeof value === 'string' && /^[a-z0-9-]+$/.test(value) && value.length > 0;
}

export function assertValidObjectId(id, label = 'resource') {
  if (!mongoose.isValidObjectId(id)) {
    throw ApiError.badRequest(`Invalid ${label} id`, 'INVALID_ID');
  }
}
