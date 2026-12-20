import api from './axios.js';
import { unwrap } from './auth.js';
import { cleanQueryParams } from './topics.js';

export const subjectsApi = {
  async list(params = {}) {
    return unwrap(await api.get('/subjects', { params: cleanQueryParams(params) }));
  },

  async getBySlug(slug) {
    return unwrap(await api.get(`/subjects/${encodeURIComponent(slug)}`)).subject;
  },
};
