import api from './axios.js';
import { unwrap } from './auth.js';
import { cleanQueryParams } from './topics.js';

export const questionsApi = {
  async list(params = {}) {
    return unwrap(await api.get('/questions', { params: cleanQueryParams(params) }));
  },

  async getBySlug(slug) {
    return unwrap(await api.get(`/questions/${encodeURIComponent(slug)}`)).question;
  },
};
