import api from './axios.js';
import { unwrap } from './auth.js';
import { cleanQueryParams } from './topics.js';

export const experiencesApi = {
  async list(params = {}) {
    return unwrap(await api.get('/experiences', { params: cleanQueryParams(params) }));
  },

  async create(payload) {
    return unwrap(await api.post('/experiences', payload)).experience;
  },

  async remove(id) {
    return unwrap(await api.delete(`/experiences/${encodeURIComponent(id)}`));
  },
};
