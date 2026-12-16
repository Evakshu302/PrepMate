import api from './axios.js';

function unwrap(response) {
  return response.data?.data ?? response.data;
}

export const authApi = {
  async register({ name, email, password }) {
    return unwrap(await api.post('/auth/register', { name, email, password }));
  },

  async login({ email, password }) {
    return unwrap(await api.post('/auth/login', { email, password }));
  },

  async logout() {
    await api.post('/auth/logout');
  },

  async refresh() {
    return unwrap(await api.post('/auth/refresh'));
  },

  async me() {
    return unwrap(await api.get('/auth/me')).user;
  },

  async updateProfile({ name }) {
    return unwrap(await api.patch('/auth/me', { name }));
  },

  async changePassword({ currentPassword, newPassword }) {
    return unwrap(await api.patch('/auth/password', { currentPassword, newPassword }));
  },

  async forgotPassword(email) {
    return unwrap(await api.post('/auth/forgot-password', { email }));
  },

  async resetPassword(token, newPassword) {
    return unwrap(await api.post('/auth/reset-password', { token, newPassword }));
  },
};

export function getApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.error?.message) return error.response.data.error.message;
  if (error?.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  if (error?.code === 'ERR_NETWORK') return 'Cannot reach the server. Please make sure the backend is running.';
  return fallback;
}

export { unwrap };
