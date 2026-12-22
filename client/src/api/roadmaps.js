import api from './axios.js';
import { unwrap } from './auth.js';
import { cleanQueryParams } from './topics.js';

export const roadmapsApi = {
  async list(params = {}) {
    return unwrap(await api.get('/roadmaps', { params: cleanQueryParams(params) }));
  },

  async getBySlug(slug) {
    return unwrap(await api.get(`/roadmaps/${encodeURIComponent(slug)}`));
  },

  async create(payload) {
    return unwrap(await api.post('/roadmaps', payload)).roadmap;
  },

  async update(id, payload) {
    return unwrap(await api.patch(`/roadmaps/${encodeURIComponent(id)}`, payload)).roadmap;
  },

  async remove(id) {
    return unwrap(await api.delete(`/roadmaps/${encodeURIComponent(id)}`));
  },

  async addTask(roadmapId, payload) {
    return unwrap(await api.post(`/roadmaps/${encodeURIComponent(roadmapId)}/tasks`, payload)).task;
  },

  async updateTask(roadmapId, taskId, payload) {
    return unwrap(
      await api.patch(`/roadmaps/${encodeURIComponent(roadmapId)}/tasks/${encodeURIComponent(taskId)}`, payload),
    ).task;
  },

  async removeTask(roadmapId, taskId) {
    return unwrap(
      await api.delete(`/roadmaps/${encodeURIComponent(roadmapId)}/tasks/${encodeURIComponent(taskId)}`),
    );
  },

  async toggleTask(slug, taskId, completed) {
    const body = completed === undefined ? {} : { completed: Boolean(completed) };
    return unwrap(
      await api.post(`/roadmaps/${encodeURIComponent(slug)}/tasks/${encodeURIComponent(taskId)}/toggle`, body),
    );
  },
};
