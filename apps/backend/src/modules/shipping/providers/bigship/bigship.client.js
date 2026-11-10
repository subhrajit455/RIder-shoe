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
      const response = await this.http.post(
        '/api/login',
        {
          username: this.userName,
          password: this.password,
        },
        { headers: { Authorization: undefined } }
      );

      const data = response.data;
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

      return this.token;
    } catch (err) {
      this.token = null;
      this.tokenExpiresAt = null;
      throw this._normalizeError(err, 'Bigship Authentication Failed');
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
      const message =
        resData?.message ||
        resData?.error ||
        resData?.errors?.[0]?.message ||
        `${fallbackMessage}: HTTP ${status}`;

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

