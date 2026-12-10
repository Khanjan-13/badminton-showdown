import axios from 'axios';

const AUTH_STORAGE_KEY = 'shuttleos_auth_session';

export function getStoredToken() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.token || null;
  } catch {
    return null;
  }
}

const api = axios.create({
  baseURL: '/api',
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.message ||
      error.response?.data?.error ||
      error.message ||
      'An unexpected network error occurred.';
    const normalizedError = new Error(message);
    normalizedError.status = error.response?.status;
    normalizedError.data = error.response?.data;
    return Promise.reject(normalizedError);
  }
);

/**
 * Calls the `/api` serverless proxy (`api/index.js`), which only accepts POST
 * requests and forwards the JSON body to the Google Apps Script backend.
 */
export async function callApi(action, payload = {}, { skipAuth = false } = {}) {
  const token = skipAuth ? null : getStoredToken();
  const requestBody = {
    action,
    ...payload,
    ...(token ? { token } : {}),
  };

  const response = await api.post('', requestBody);
  const result = response.data;

  if (result && result.success === false) {
    const err = new Error(result.message || 'Tournament backend rejected the request.');
    err.data = result;
    throw err;
  }

  return result?.data !== undefined ? result.data : result;
}

export { AUTH_STORAGE_KEY };
export default api;
