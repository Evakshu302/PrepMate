import api from './axios.js';
import { unwrap } from './auth.js';
import { cleanQueryParams } from './topics.js';

export const mcqsApi = {
  async list(params = {}) {
    return unwrap(await api.get('/mcqs', { params: cleanQueryParams(params) }));
  },

  async getById(id, params = {}) {
    return unwrap(await api.get(`/mcqs/${encodeURIComponent(id)}`, { params: cleanQueryParams(params) })).mcq;
  },

  async checkAnswer(id, selectedOptionIndex) {
    return unwrap(await api.post(`/mcqs/${encodeURIComponent(id)}/check`, { selectedOptionIndex }));
  },

  async create(payload) {
    return unwrap(await api.post('/mcqs', payload)).mcq;
  },

  async update(id, payload) {
    return unwrap(await api.patch(`/mcqs/${encodeURIComponent(id)}`, payload)).mcq;
  },

  async remove(id) {
    return unwrap(await api.delete(`/mcqs/${encodeURIComponent(id)}`));
  },
};

export const quizzesApi = {
  async submitAttempt({ subject, answers, timeSpentSeconds }) {
    const payload = {
      ...(subject ? { subject } : {}),
      answers,
      ...(timeSpentSeconds !== undefined ? { timeSpentSeconds } : {}),
    };
    return unwrap(await api.post('/quizzes/attempts', payload)).attempt;
  },

  async listAttempts(params = {}) {
    return unwrap(await api.get('/quizzes/attempts', { params: cleanQueryParams(params) }));
  },

  async getAttempt(id) {
    return unwrap(await api.get(`/quizzes/attempts/${encodeURIComponent(id)}`)).attempt;
  },
};
