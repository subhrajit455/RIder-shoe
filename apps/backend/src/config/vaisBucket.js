const axios = require('axios');
const FormData = require('form-data');
const { env } = require('./env');

class VaisBucketClient {
  constructor() {
    this.baseUrl = env.VAIS_BUCKET_BASE_URL || 'https://apibucket.vais.co.in/api/v1/user';
  }

  isConfigured() {
    const key = env.VAIS_BUCKET_API_KEY;
    return Boolean(key && key.trim() && key !== 'your_api_key_here');
  }

  getHeaders(customHeaders = {}) {
    return {
      'X-API-Key': env.VAIS_BUCKET_API_KEY,
      ...customHeaders,
    };
  }

  getBaseUrl() {
    return env.VAIS_BUCKET_BASE_URL || this.baseUrl || 'https://apibucket.vais.co.in/api/v1/user';
  }

  /**
   * Upload file buffer or stream to VaisBucket
   * @param {Object} options
   * @param {Buffer} options.buffer - file buffer
   * @param {string} [options.filename='upload.jpg'] - filename
   * @param {string} [options.visibility='public'] - public or private
   * @param {string} [options.folderId] - optional folder ID
   * @returns {Promise<{ fileId: string, fileUrl: string, ... }>}
   */
  async uploadFile({ buffer, filename = 'upload.jpg', visibility = 'public', folderId }) {
    const form = new FormData();
    form.append('visibility', visibility);

    const targetFolderId = folderId || env.VAIS_PRODUCTS_FOLDER_ID;
    if (targetFolderId) {
      form.append('folderId', targetFolderId);
    }

    form.append('file', buffer, filename);

    const url = `${this.getBaseUrl()}/files/upload`;
    const response = await axios.post(url, form, {
      headers: {
        ...this.getHeaders(),
        ...form.getHeaders(),
      },
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
    });

    const resData = response.data?.data || response.data?.file || response.data;
    const fileId = resData?.fileId || resData?.id || resData?._id;
    const fileUrl = resData?.fileUrl || resData?.url;

    return {
      fileId,
      fileUrl,
      ...resData,
    };
  }

  /**
   * Permanently delete a file by its fileId
   * @param {string} fileId
   * @returns {Promise<Object>}
   */
  async deleteFile(fileId) {
    if (!fileId) return null;
    const url = `${this.getBaseUrl()}/files/${fileId}`;
    const response = await axios.delete(url, {
      headers: this.getHeaders(),
    });
    return response.data;
  }

  /**
   * List files from VaisBucket
   * @param {Object} [params]
   * @returns {Promise<Object>}
   */
  async listFiles(params = {}) {
    const url = `${this.getBaseUrl()}/files`;
    const response = await axios.get(url, {
      headers: this.getHeaders(),
      params,
    });
    return response.data;
  }

  /**
   * List folders from VaisBucket
   * @param {Object} [params]
   * @returns {Promise<Object>}
   */
  async getFolders(params = { all: true }) {
    const url = `${this.getBaseUrl()}/folders`;
    const response = await axios.get(url, {
      headers: this.getHeaders(),
      params,
    });
    return response.data;
  }

  /**
   * Create folder in VaisBucket
   * @param {Object} data
   * @param {string} data.name
   * @param {string} [data.parentFolderId]
   * @returns {Promise<Object>}
   */
  async createFolder({ name, parentFolderId }) {
    const url = `${this.getBaseUrl()}/folders`;
    const response = await axios.post(
      url,
      { name, parentFolderId },
      {
        headers: this.getHeaders({ 'Content-Type': 'application/json' }),
      }
    );
    return response.data;
  }

  /**
   * Get folder details by ID
   * @param {string} id
   * @returns {Promise<Object>}
   */
  async getFolderById(id) {
    const url = `${this.getBaseUrl()}/folders/${id}`;
    const response = await axios.get(url, {
      headers: this.getHeaders(),
    });
    return response.data;
  }
}

module.exports = new VaisBucketClient();
