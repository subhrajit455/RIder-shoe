import axios from 'axios';

/**
 * Creates a configured Axios client instance with automatic JWT Bearer attachment,
 * deduplicated token refresh queue, and error normalization.
 *
 * @param {Object} options
 * @param {string} options.baseURL Base API URL (e.g. '/api/v1' or 'http://localhost:5000/api/v1')
 * @param {Function} options.getAccessToken Function returning current in-memory access token
 * @param {Function} options.setAccessToken Function to update access token in state
 * @param {string} options.refreshEndpoint Path to refresh endpoint (e.g. '/auth/admin/refresh' or '/auth/customer/refresh')
 * @param {Function} [options.onSessionExpired] Callback invoked when refresh token is invalid/revoked
 * @returns {import('axios').AxiosInstance}
 */
export function createApiClient({
  baseURL = '/api/v1',
  getAccessToken = () => null,
  setAccessToken = () => {},
  refreshEndpoint = '/auth/customer/refresh',
  onSessionExpired = () => {},
} = {}) {
  const client = axios.create({
    baseURL,
    withCredentials: true, // Sends HTTP-only refresh cookies
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
  });

  // Mutex state for concurrent refresh handling
  let isRefreshing = false;
  let failedQueue = [];

  const processQueue = (error, token = null) => {
    failedQueue.forEach(prom => {
      if (error) {
        prom.reject(error);
      } else {
        prom.resolve(token);
      }
    });
    failedQueue = [];
  };

  // Request Interceptor: Attach current access token
  client.interceptors.request.use(
    config => {
      const token = getAccessToken();
      if (token && !config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    error => Promise.reject(error)
  );

  // Response Interceptor: Token refresh and Error normalization
  client.interceptors.response.use(
    response => {
      // Unpack standard Younora response: { success: true, message, data, meta }
      return response.data;
    },
    async error => {
      const originalRequest = error.config;

      // Handle 401 Unauthorized with token refresh mutex
      if (
        error.response?.status === 401 &&
        originalRequest &&
        !originalRequest._retry &&
        !originalRequest.url?.includes('/refresh') &&
        !originalRequest.url?.includes('/login')
      ) {
        if (isRefreshing) {
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          })
            .then(token => {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              return client(originalRequest);
            })
            .catch(err => Promise.reject(err));
        }

        originalRequest._retry = true;
        isRefreshing = true;

        try {
          // Attempt refresh using credentials (cookie) and endpoint-scoped fallback payload
          const rtKey = refreshEndpoint.includes('admin')
            ? 'ynr_admin_rt'
            : refreshEndpoint.includes('customer')
              ? 'ynr_cust_rt'
              : null;
          const fallbackToken =
            typeof window !== 'undefined' && rtKey
              ? window.localStorage?.getItem(rtKey)
              : null;
          const refreshRes = await client.post(
            refreshEndpoint,
            fallbackToken ? { refreshToken: fallbackToken } : {},
            { _retry: true }
          );
          const newAccessToken = refreshRes?.data?.accessToken || refreshRes?.accessToken;

          if (newAccessToken) {
            setAccessToken(newAccessToken);
            processQueue(null, newAccessToken);
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            return client(originalRequest);
          } else {
            throw new Error('Refresh response missing access token');
          }
        } catch (refreshErr) {
          processQueue(refreshErr, null);
          onSessionExpired();
          return Promise.reject(normalizeError(refreshErr));
        } finally {
          isRefreshing = false;
        }
      }

      return Promise.reject(normalizeError(error));
    }
  );

  return client;
}

/**
 * Normalize Axios and network errors into Younora AppError contract
 * @param {any} error
 * @returns {Object}
 */
export function normalizeError(error) {
  if (error.response?.data) {
    const data = error.response.data;
    return {
      message: data.message || 'An unexpected server error occurred',
      code: data.code || `HTTP_${error.response.status}`,
      errors: Array.isArray(data.errors) ? data.errors : [],
      statusCode: error.response.status,
    };
  }

  if (error.request) {
    return {
      message: 'Network error: Unable to communicate with the server. Please check your connection.',
      code: 'NETWORK_ERROR',
      errors: [],
      statusCode: 0,
    };
  }

  return {
    message: error.message || 'An unknown client error occurred',
    code: 'CLIENT_ERROR',
    errors: [],
    statusCode: 0,
  };
}

