import axios from 'axios';

const LEGACY_TOKEN_KEY = 'prepmate-token';
export const UNAUTHORIZED_EVENT = 'prepmate:unauthorized';
export const TOKEN_REFRESHED_EVENT = 'prepmate:token-refreshed';

let accessToken = null;
let refreshPromise = null;

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token) {
  accessToken = token || null;
  try {
    localStorage.removeItem(LEGACY_TOKEN_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

export function clearAccessToken() {
  accessToken = null;
  try {
    localStorage.removeItem(LEGACY_TOKEN_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

const api = axios.create({
  baseURL: import.meta.env?.VITE_API_BASE_URL || 'http://localhost:5000/api/v1',
  timeout: 15000,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const url = originalRequest?.url || '';
    const isAuthEndpoint = url.includes('/auth/');

    if (error.response?.status === 401 && !isAuthEndpoint && !originalRequest?._retry) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = api
            .post('/auth/refresh')
            .then((res) => {
              const refreshed = res.data?.data;
              if (refreshed?.accessToken) {
                setAccessToken(refreshed.accessToken);
                window.dispatchEvent(new CustomEvent(TOKEN_REFRESHED_EVENT, { detail: refreshed }));
              }
              return refreshed;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const refreshed = await refreshPromise;
        if (refreshed?.accessToken) {
          originalRequest.headers.Authorization = `Bearer ${refreshed.accessToken}`;
          return api(originalRequest);
        }
      } catch {
        // Refresh failed; fall through to clear session.
      }
      clearAccessToken();
      window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
    }

    return Promise.reject(error);
  },
);

export default api;
