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

  async create(payload) {
    return unwrap(await api.post('/subjects', payload)).subject;
  },

  async update(id, payload) {
    return unwrap(await api.patch(`/subjects/${encodeURIComponent(id)}`, payload)).subject;
  },

  async remove(id) {
    return unwrap(await api.delete(`/subjects/${encodeURIComponent(id)}`));
  },
};
