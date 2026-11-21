import { createApiClient } from '@younora/shared-ui';

let inMemoryCustomerToken = localStorage.getItem('ynr_cust_at') || null;

const rawApiBase = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? 'https://younora.onrender.com' : '');
const apiBase = rawApiBase.replace(/\/+$/, '');

export const api = createApiClient({
  baseURL: `${apiBase}/api/v1`,
  getAccessToken: () => inMemoryCustomerToken,
  setAccessToken: token => {
    inMemoryCustomerToken = token;
    if (token) {
      localStorage.setItem('ynr_cust_at', token);
    } else {
      localStorage.removeItem('ynr_cust_at');
    }
  },
  refreshEndpoint: '/auth/customer/refresh',
  onSessionExpired: () => {
    inMemoryCustomerToken = null;
    localStorage.removeItem('ynr_cust_at');
    localStorage.removeItem('ynr_cust_profile');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new window.CustomEvent('ynr:cust_session_expired'));
    }
  },
});

// Guest account support disabled - commented out:
// export function getGuestToken() {
//   if (typeof window === 'undefined') return null;
//   try {
//     let token = localStorage.getItem('ynr_guest_token');
//     if (!token) {
//       token = 'gst_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
//       localStorage.setItem('ynr_guest_token', token);
//     }
//     return token;
//   } catch {
//     return null;
//   }
// }
//
// Request Interceptor: Attach x-guest-token header
// api.interceptors.request.use(
//   config => {
//     const guestToken = getGuestToken();
//     if (guestToken && !config.headers['x-guest-token']) {
//       config.headers['x-guest-token'] = guestToken;
//     }
//     return config;
//   },
//   error => Promise.reject(error)
// );
export function getGuestToken() {
  return null;
}

export function setCustomerToken(token) {
  inMemoryCustomerToken = token;
  if (token) {
    localStorage.setItem('ynr_cust_at', token);
  } else {
    localStorage.removeItem('ynr_cust_at');
  }
}

export function getCustomerToken() {
  return inMemoryCustomerToken;
}

