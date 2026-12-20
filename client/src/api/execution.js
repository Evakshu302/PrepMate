import api from './axios.js';
import { unwrap } from './auth.js';
import { cleanQueryParams } from './topics.js';

export const executionApi = {
  async getLanguages() {
    return unwrap(await api.get('/execute/languages')).languages;
  },

  async run({ questionId, questionSlug, language, code, customInput }) {
    const payload = {
      ...(questionId ? { questionId } : {}),
      ...(questionSlug ? { questionSlug } : {}),
      language,
      code,
      ...(customInput !== undefined ? { customInput } : {}),
    };
    return unwrap(await api.post('/execute/run', payload));
  },

  async submit({ questionId, questionSlug, language, code }) {
    const payload = {
      ...(questionId ? { questionId } : {}),
      ...(questionSlug ? { questionSlug } : {}),
      language,
      code,
    };
    return unwrap(await api.post('/execute/submit', payload));
  },

  async listSubmissions(params = {}) {
    return unwrap(await api.get('/submissions', { params: cleanQueryParams(params) }));
  },

  async getSubmission(id) {
    return unwrap(await api.get(`/submissions/${encodeURIComponent(id)}`)).submission;
  },
};
