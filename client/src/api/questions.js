import api from './axios.js';
import { unwrap } from './auth.js';
import { cleanQueryParams } from './topics.js';

export const questionsApi = {
  async list(params = {}) {
    return unwrap(await api.get('/questions', { params: cleanQueryParams(params) }));
  },

  async getBySlug(slug, params = {}) {
    return unwrap(await api.get(`/questions/${encodeURIComponent(slug)}`, { params: cleanQueryParams(params) }))
      .question;
  },

  async create(payload) {
    return unwrap(await api.post('/questions', payload)).question;
  },

  async update(id, payload) {
    return unwrap(await api.patch(`/questions/${encodeURIComponent(id)}`, payload)).question;
  },

  async remove(id) {
    return unwrap(await api.delete(`/questions/${encodeURIComponent(id)}`));
  },
};
