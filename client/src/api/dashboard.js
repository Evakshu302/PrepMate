import api from './axios.js';
import { unwrap } from './auth.js';

export const dashboardApi = {
  async getDashboard() {
    return unwrap(await api.get('/dashboard'));
  },

  async getActivities(params = {}) {
    return unwrap(await api.get('/activities', { params }));
  },
};
