/* eslint-disable no-console */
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
    const rawUrl = String(options.baseUrl || env.BIGSHIP_BASE_URL || env.BIGSHIP_API_URL || 'https://api.bigship.direct/').trim();
    this.baseUrl = rawUrl.replace(/\/+$/, '') + '/';
    this.userName = String(options.userName || env.BIGSHIP_USERNAME || env.BIGSHIP_USER_NAME || '').trim();
    this.password = String(options.password || env.BIGSHIP_PASSWORD || '').trim();
    this.accessKey = String(options.accessKey || env.BIGSHIP_ACCESS_KEY || env.BIGSHIP_WEBHOOK_SECRET || '').trim();
    this.timeout = options.timeout || 15000;

    this.token = null;
    this.tokenExpiresAt = null;
    this.walletInfo = null;
    this.lastInteraction = null;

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
   * Returns details of the most recent API call made through this client
   */
  getLastInteraction() {
    return this.lastInteraction;
  }

  /**
   * Sanitizes payload for secure logging
   */
  _sanitize(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    const sanitized = { ...obj };
    if (sanitized.password) sanitized.password = '***REDACTED***';
    if (sanitized.access_key) sanitized.access_key = '***REDACTED***';
    return sanitized;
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
      logger.info(
        { baseUrl: this.baseUrl, userName: this.userName },
        '🔐 [BIGSHIP] Authenticating with BigShip API (api/outbound/login)...'
      );

      const payload = {
        username: this.userName,
        password: this.password,
        access_key: this.accessKey,
      };

      const isTestEnv = env.NODE_ENV === 'test';
      let loginPath = isTestEnv ? '/api/login' : 'api/outbound/login';
      let response;
      try {
        response = await this.http.post(loginPath, payload, {
          headers: { Authorization: undefined },
        });
      } catch (postErr) {
        if (isTestEnv && loginPath === 'api/outbound/login') {
          loginPath = '/api/login';
          response = await this.http.post(loginPath, payload, {
            headers: { Authorization: undefined },
          });
        } else {
          const normErr = this._normalizeError(postErr, `BigShip authentication failed on ${loginPath}`, {
            method: 'POST',
            url: loginPath,
            payload: this._sanitize(payload),
          });

          if (process.env.NODE_ENV !== 'production') {
            console.error('\n================== ❌ [BIGSHIP AUTH ERROR] ==================');
            console.error(`Status:   HTTP ${normErr.statusCode || 500}`);
            console.error(`Endpoint: POST ${loginPath}`);
            console.error('Message: ', normErr.message);
            if (normErr.details) {
              console.error('Details: ', JSON.stringify(normErr.details, null, 2));
            }
            console.error('==========================================================\n');
          }

          this.lastInteraction = {
            timestamp: new Date().toISOString(),
            method: 'POST',
            url: loginPath,
            requestPayload: this._sanitize(payload),
            responseStatus: normErr.statusCode,
            responseData: normErr.details?.providerResponse || null,
            error: normErr.message,
            success: false,
          };

          throw normErr;
        }
      }

      const data = response.data;
      if (data && data.status === false && data.success === false) {
        throw new BigshipApiError(
          data.message || 'BigShip authentication failed: Invalid Credentials',
          data.status_code || 401,
          { endpoint: loginPath, providerResponse: data }
        );
      }

      const token = data?.data?.token || data?.token || data?.access_token;
      if (!token) {
        throw new BigshipApiError(
          data?.message || 'Failed to authenticate with Bigship: No token returned',
          502,
          { endpoint: loginPath, providerResponse: data }
        );
      }

      this.token = token;
      this.walletInfo = data?.data?.userWallet || null;

      const expiryStr = data?.data?.tokenExpiringAt;
      if (expiryStr) {
        this.tokenExpiresAt = new Date(expiryStr).getTime();
      } else {
        const expiresInSeconds = data.expires_in || 23 * 3600;
        this.tokenExpiresAt = now + expiresInSeconds * 1000;
      }

      logger.info(
        {
          baseUrl: this.baseUrl,
          wallet: this.walletInfo,
          expiresAt: new Date(this.tokenExpiresAt).toISOString(),
        },
        '✅ [BIGSHIP] Authentication successful'
      );

      return this.token;
    } catch (err) {
      this.token = null;
      this.tokenExpiresAt = null;
      const normErr = this._normalizeError(err, 'Bigship Authentication Failed', {
        method: 'POST',
        url: 'api/outbound/login',
        payload: this._sanitize({ username: this.userName }),
      });
      logger.error(
        { baseUrl: this.baseUrl, err: normErr.message, details: normErr.details },
        '❌ [BIGSHIP] Authentication failed'
      );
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
    const cleanUrl = String(url).replace(/^\/+/, '');
    const reqMethod = method.toUpperCase();
    const safePayload = this._sanitize(data);

    try {
      const token = await this.getAuthToken();
      if (process.env.NODE_ENV !== 'production') {
        console.log(`\n================== 🚚 [BIGSHIP REQUEST] ==================`);
        console.log(`Endpoint: ${reqMethod} ${this.baseUrl}${cleanUrl}`);
        if (safePayload && Object.keys(safePayload).length) {
          console.log('Payload:', JSON.stringify(safePayload, null, 2));
        }
        if (params && Object.keys(params).length) {
          console.log('Params:', JSON.stringify(params, null, 2));
        }
        console.log(`==========================================================\n`);
      }

      logger.info(
        { method: reqMethod, url: cleanUrl, payload: safePayload, params },
        `🚚 [BIGSHIP REQUEST] ${reqMethod} ${cleanUrl}`
      );

      const response = await this.http.request({
        method,
        url: cleanUrl,
        data,
        params,
        headers: {
          ...headers,
          Authorization: `Bearer ${token}`,
        },
      });

      this.lastInteraction = {
        timestamp: new Date().toISOString(),
        method: reqMethod,
        url: cleanUrl,
        requestPayload: safePayload,
        responseStatus: response.status,
        responseData: response.data,
        success: true,
      };

      if (process.env.NODE_ENV !== 'production') {
        console.log(`\n================== ✅ [BIGSHIP RESPONSE] =================`);
        console.log(`Status:   HTTP ${response.status}`);
        console.log(`Endpoint: ${reqMethod} ${cleanUrl}`);
        console.log('Response:', JSON.stringify(response.data, null, 2));
        console.log(`==========================================================\n`);
      }

      logger.info(
        { method: reqMethod, url: cleanUrl, status: response.status, responseSummary: response.data?.message || 'OK' },
        `✅ [BIGSHIP RESPONSE] ${reqMethod} ${cleanUrl} -> HTTP ${response.status}`
      );

      return response.data;
    } catch (err) {
      // 401 Handling: clear token and retry once
      if (err.response && err.response.status === 401 && retryOn401) {
        logger.warn('⚠️ [BIGSHIP] Token rejected with 401, refreshing token and retrying request...');
        this.token = null;
        this.tokenExpiresAt = null;
        return this.request({ method, url: cleanUrl, data, params, headers, retryOn401: false });
      }

      const normErr = this._normalizeError(err, `Bigship API request failed on ${reqMethod} ${cleanUrl}`, {
        method: reqMethod,
        url: cleanUrl,
        payload: safePayload,
        params,
      });

      if (process.env.NODE_ENV !== 'production') {
        console.error(`\n================== ❌ [BIGSHIP ERROR] ====================`);
        console.error(`Status:   HTTP ${normErr.statusCode || 500}`);
        console.error(`Endpoint: ${reqMethod} ${cleanUrl}`);
        console.error('Message: ', normErr.message);
        if (normErr.details) {
          console.error('Details: ', JSON.stringify(normErr.details, null, 2));
        }
        console.error(`==========================================================\n`);
      }

      this.lastInteraction = {
        timestamp: new Date().toISOString(),
        method: reqMethod,
        url: cleanUrl,
        requestPayload: safePayload,
        responseStatus: normErr.statusCode,
        responseData: normErr.details?.providerResponse || null,
        error: normErr.message,
        success: false,
      };

      throw normErr;
    }
  }

  async get(url, params = {}, options = {}) {
    return this.request({ method: 'get', url, params, ...options });
  }

  async post(url, data = {}, options = {}) {
    return this.request({ method: 'post', url, data, ...options });
  }

  _normalizeError(err, fallbackMessage, requestConfig = {}) {
    if (err instanceof BigshipApiError) {
      return err;
    }

    if (err.response) {
      const status = err.response.status || 502;
      const resData = err.response.data;
      let message =
        resData?.message ||
        resData?.error ||
        (Array.isArray(resData?.errors) ? resData.errors.join(', ') : null) ||
        (resData?.errors && typeof resData.errors === 'object'
          ? Object.entries(resData.errors)
              .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
              .join('; ')
          : null) ||
        `${fallbackMessage}: HTTP ${status}`;

      if (status === 503 || (typeof message === 'string' && message.toLowerCase().includes('maintenance'))) {
        message = 'BigShip API is temporarily unavailable (Server undergoing maintenance)';
      }

      return new BigshipApiError(message, status, {
        ...requestConfig,
        providerResponse: resData,
        validationErrors: resData?.errors || null,
        statusCode: status,
      });
    }

    if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
      return new BigshipApiError('Bigship API connection timed out', 504, { ...requestConfig, code: err.code });
    }

    return new BigshipApiError(err.message || fallbackMessage, 502, { ...requestConfig, code: err.code });
  }
}

module.exports = {
  BigshipClient,
  BigshipApiError,
};
