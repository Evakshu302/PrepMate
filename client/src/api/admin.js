import api from './axios.js';
import { unwrap } from './auth.js';
import { cleanQueryParams } from './topics.js';

export const adminApi = {
  async getStats() {
    return unwrap(await api.get('/admin/stats'));
  },

  async listUsers(params = {}) {
    return unwrap(await api.get('/admin/users', { params: cleanQueryParams(params) }));
  },

  async getUser(id) {
    return unwrap(await api.get(`/admin/users/${encodeURIComponent(id)}`));
  },

  async updateUser(id, payload) {
    return unwrap(await api.patch(`/admin/users/${encodeURIComponent(id)}`, payload)).user;
  },

  async deactivateUser(id) {
    return unwrap(await api.post(`/admin/users/${encodeURIComponent(id)}/deactivate`)).user;
  },

  async activateUser(id) {
    return unwrap(await api.post(`/admin/users/${encodeURIComponent(id)}/activate`)).user;
  },

  async listExperiences(params = {}) {
    return unwrap(await api.get('/admin/experiences', { params: cleanQueryParams(params) }));
  },

  async moderateExperience(id, payload) {
    return unwrap(await api.patch(`/admin/experiences/${encodeURIComponent(id)}/moderate`, payload)).experience;
  },

  async getModerationQueue(params = {}) {
    return unwrap(await api.get('/admin/moderation', { params: cleanQueryParams(params) }));
  },

  async moderateContent(entityType, id, payload) {
    return unwrap(
      await api.patch(`/admin/moderation/${encodeURIComponent(entityType)}/${encodeURIComponent(id)}`, payload),
    );
  },
};
