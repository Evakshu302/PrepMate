import api from './axios.js';
import { unwrap } from './auth.js';
import { cleanQueryParams } from './topics.js';

export const mockInterviewsApi = {
  async list(params = {}) {
    return unwrap(await api.get('/mock-interviews', { params: cleanQueryParams(params) }));
  },

  async summary() {
    return unwrap(await api.get('/mock-interviews/summary'));
  },

  async getById(id) {
    return unwrap(await api.get(`/mock-interviews/${encodeURIComponent(id)}`)).interview;
  },

  async create(payload) {
    return unwrap(await api.post('/mock-interviews', payload)).interview;
  },

  async update(id, payload) {
    return unwrap(await api.patch(`/mock-interviews/${encodeURIComponent(id)}`, payload)).interview;
  },

  async addQuestions(id, payload) {
    return unwrap(await api.post(`/mock-interviews/${encodeURIComponent(id)}/questions`, payload)).interview;
  },

  async submitAnswers(id, answers) {
    return unwrap(await api.post(`/mock-interviews/${encodeURIComponent(id)}/answers`, { answers })).interview;
  },

  async complete(id, payload) {
    return unwrap(await api.post(`/mock-interviews/${encodeURIComponent(id)}/complete`, payload));
  },

  async remove(id) {
    return unwrap(await api.delete(`/mock-interviews/${encodeURIComponent(id)}`));
  },
};
