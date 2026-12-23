import api from './axios.js';
import { unwrap } from './auth.js';
import { cleanQueryParams } from './topics.js';

export const companiesApi = {
  async list(params = {}) {
    return unwrap(await api.get('/companies', { params: cleanQueryParams(params) }));
  },

  async getBySlug(slug) {
    return unwrap(await api.get(`/companies/${encodeURIComponent(slug)}`));
  },

  async create(payload) {
    return unwrap(await api.post('/companies', payload)).company;
  },

  async update(id, payload) {
    return unwrap(await api.patch(`/companies/${encodeURIComponent(id)}`, payload)).company;
  },

  async remove(id) {
    return unwrap(await api.delete(`/companies/${encodeURIComponent(id)}`));
  },
};
