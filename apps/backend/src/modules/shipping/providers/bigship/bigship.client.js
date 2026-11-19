const axios = require('axios');
const { env } = require('../../../../config/env');
const logger = require('../../../../core/logger');

class BigshipApiError extends Error {
  constructor(message, statusCode = 502, details = null) {
    super(message);
    this.name = 'BigshipApiError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

class BigshipClient {
  constructor(options = {}) {
    this.baseUrl = options.baseUrl || env.BIGSHIP_API_URL || 'https://api.bigship.in';
    this.userName = options.userName || env.BIGSHIP_USER_NAME || '';
    this.password = options.password || env.BIGSHIP_PASSWORD || '';
    this.accessKey = options.accessKey || env.BIGSHIP_ACCESS_KEY || env.BIGSHIP_WEBHOOK_SECRET || '';
    this.timeout = options.timeout || 10000;

    this.token = null;
    this.tokenExpiresAt = null;

    this.http = axios.create({
      baseURL: this.baseUrl,
      timeout: this.timeout,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    });
  }

  /**
   * Acquires or reuses cached authentication bearer token
   * @returns {Promise<string>}
   */
  async getAuthToken() {
    const now = Date.now();
    if (this.token && this.tokenExpiresAt && this.tokenExpiresAt > now + 60000) {
      return this.token;
    }

    try {
      logger.info({ baseUrl: this.baseUrl, userName: this.userName }, '🔐 Authenticating with BigShip API...');
      const payload = {
        user_name: this.userName,
        username: this.userName,
        password: this.password,
      };
      if (this.accessKey) {
        payload.access_key = this.accessKey;
      }

      let response;
      const loginEndpoint = this.accessKey ? '/api/login/user' : '/api/login';
      try {
        response = await this.http.post(loginEndpoint, payload, {
          headers: { Authorization: undefined },
        });
        // If login/user endpoint returned data without a token, fallback to /api/login
        if (loginEndpoint !== '/api/login' && !response.data?.token && !response.data?.data?.token && !response.data?.access_token) {
          response = await this.http.post('/api/login', payload, {
            headers: { Authorization: undefined },
          });
        }
      } catch (err) {
        if (err.response && (err.response.status === 404 || err.response.status === 400)) {
          response = await this.http.post('/api/login', payload, {
            headers: { Authorization: undefined },
          });
        } else {
          throw err;
        }
      }

      const data = response.data;
      if (data && data.success === false) {
        throw new BigshipApiError(
          data.message || 'BigShip authentication failed: Invalid Credentials',
          401,
          data
        );
      }

      const token = data.token || data.data?.token || data.access_token;

      if (!token) {
        throw new BigshipApiError(
          data.message || 'Failed to authenticate with Bigship: No token returned',
          502,
          data
        );
      }

      this.token = token;
      // Default to 23 hours validity if not specified
      const expiresInSeconds = data.expires_in || 23 * 3600;
      this.tokenExpiresAt = now + expiresInSeconds * 1000;
      logger.info({ baseUrl: this.baseUrl }, '✅ BigShip authentication successful');

      return this.token;
    } catch (err) {
      this.token = null;
      this.tokenExpiresAt = null;
      const normErr = this._normalizeError(err, 'Bigship Authentication Failed');
      logger.error({ baseUrl: this.baseUrl, err: normErr.message, details: normErr.details }, '❌ BigShip authentication failed');
      throw normErr;
    }
  }

  /**
   * Executes HTTP request with automatic token injection and 401 recovery
   * @param {Object} config
   * @param {string} config.method
   * @param {string} config.url
   * @param {Object} [config.data]
   * @param {Object} [config.params]
   * @param {Object} [config.headers]
   * @param {boolean} [config.retryOn401=true]
   * @returns {Promise<any>}
   */
  async request({ method, url, data, params, headers = {}, retryOn401 = true }) {
    try {
      const token = await this.getAuthToken();
      logger.info({ method: method.toUpperCase(), url, baseUrl: this.baseUrl }, '🚚 Sending request to BigShip API');
      const response = await this.http.request({
        method,
        url,
        data,
        params,
        headers: {
          ...headers,
          Authorization: `Bearer ${token}`,
        },
      });

      logger.info({ method: method.toUpperCase(), url, status: response.status }, '✅ BigShip API response received');
      return response.data;
    } catch (err) {
      // 401 Handling: clear token and retry once
      if (err.response && err.response.status === 401 && retryOn401) {
        logger.warn('Bigship token rejected with 401, refreshing token and retrying request');
        this.token = null;
        this.tokenExpiresAt = null;
        return this.request({ method, url, data, params, headers, retryOn401: false });
      }

      throw this._normalizeError(err, `Bigship API request failed on ${method.toUpperCase()} ${url}`);
    }
  }

  async get(url, params = {}, options = {}) {
    return this.request({ method: 'get', url, params, ...options });
  }

  async post(url, data = {}, options = {}) {
    return this.request({ method: 'post', url, data, ...options });
  }

  _normalizeError(err, fallbackMessage) {
    if (err instanceof BigshipApiError) {
      return err;
    }

    if (err.response) {
      const status = err.response.status || 502;
      const resData = err.response.data;
      let message =
        resData?.message ||
        resData?.error ||
        resData?.errors?.[0]?.message ||
        `${fallbackMessage}: HTTP ${status}`;

      if (status === 503 || (typeof message === 'string' && message.toLowerCase().includes('maintenance'))) {
        message = 'BigShip API is temporarily unavailable (Server undergoing maintenance)';
      }

      return new BigshipApiError(message, status, resData);
    }

    if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
      return new BigshipApiError('Bigship API connection timed out', 504, { code: err.code });
    }

    return new BigshipApiError(err.message || fallbackMessage, 502, { code: err.code });
  }
}

module.exports = {
  BigshipClient,
  BigshipApiError,
};

