import api from './axios.js';
import { unwrap } from './auth.js';

export function cleanQueryParams(params = {}) {
  const cleaned = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export const topicsApi = {
  async list(params = {}) {
    return unwrap(await api.get('/topics', { params: cleanQueryParams(params) }));
  },

  async getBySlug(slug) {
    return unwrap(await api.get(`/topics/${encodeURIComponent(slug)}`)).topic;
  },
};
