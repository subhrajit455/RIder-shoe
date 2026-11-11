import { createApiClient } from '@younora/shared-ui';

let inMemoryCustomerToken = localStorage.getItem('ynr_cust_at') || null;

export const api = createApiClient({
  baseURL: '/api/v1',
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
  },
});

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

