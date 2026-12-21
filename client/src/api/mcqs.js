import api from './axios.js';
import { unwrap } from './auth.js';
import { cleanQueryParams } from './topics.js';

export const mcqsApi = {
  async list(params = {}) {
    return unwrap(await api.get('/mcqs', { params: cleanQueryParams(params) }));
  },

  async getById(id) {
    return unwrap(await api.get(`/mcqs/${encodeURIComponent(id)}`)).mcq;
  },

  async checkAnswer(id, selectedOptionIndex) {
    return unwrap(await api.post(`/mcqs/${encodeURIComponent(id)}/check`, { selectedOptionIndex }));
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
