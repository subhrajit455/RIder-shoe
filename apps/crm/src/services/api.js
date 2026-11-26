import { createApiClient } from '@younora/shared-ui';

let inMemoryToken = localStorage.getItem('ynr_admin_at') || null;

const rawApiBase =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_BACKEND_URL ||
  (import.meta.env.PROD ? 'https://younora.onrender.com' : '');
const apiBase = rawApiBase.replace(/\/+$/, '');

export const api = createApiClient({
  baseURL: `${apiBase}/api/v1`,
  getAccessToken: () => inMemoryToken,
  setAccessToken: token => {
    inMemoryToken = token;
    if (token) {
      localStorage.setItem('ynr_admin_at', token);
    } else {
      localStorage.removeItem('ynr_admin_at');
    }
  },
  refreshEndpoint: '/auth/admin/refresh',
  onSessionExpired: () => {
    inMemoryToken = null;
    localStorage.removeItem('ynr_admin_at');
    // Redirect to login if in protected route
    if (window.location.pathname !== '/login') {
      window.location.href = '/login?expired=1';
    }
  },
});

export function setAdminToken(token) {
  inMemoryToken = token;
  if (token) {
    localStorage.setItem('ynr_admin_at', token);
  } else {
    localStorage.removeItem('ynr_admin_at');
  }
}

export function getAdminToken() {
  return inMemoryToken;
}

