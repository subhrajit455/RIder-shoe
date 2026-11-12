const { Readable } = require('stream');
const path = require('path');
const fs = require('fs');
const cloudinary = require('../../config/cloudinary');
const { env } = require('../../config/env');
const AppError = require('../../core/errors/appError');
const logger = require('../../core/logger');

class UploadService {
  /**
   * Save an in-memory buffer to local disk storage as a reliable fallback in development
   */
  async saveLocalFile({ buffer, folder = 'general', filename }) {
    const cleanFolder = folder.replace(/^younora\/?/, '').replace(/[^a-zA-Z0-9_-]/g, '') || 'general';
    const uploadsDir = path.join(__dirname, '../../../public/uploads', cleanFolder);
    await fs.promises.mkdir(uploadsDir, { recursive: true });

    const ext = filename && path.extname(filename) ? path.extname(filename) : '.jpg';
    const baseName = filename ? path.basename(filename, ext).replace(/[^a-zA-Z0-9_-]/g, '_') : 'img';
    const uniqueName = `${baseName}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}${ext}`;
    const filePath = path.join(uploadsDir, uniqueName);

    await fs.promises.writeFile(filePath, buffer);

    const relativeUrl = `/uploads/${cleanFolder}/${uniqueName}`;
    const mockPublicId = `local/${cleanFolder}/${uniqueName}`;

    return {
      url: relativeUrl,
      publicId: mockPublicId,
      format: ext.replace('.', '') || 'jpg',
      width: 800,
      height: 800,
      bytes: buffer.length,
      originalFilename: filename || uniqueName,
    };
  }

  /**
   * Upload an in-memory buffer to Cloudinary with local storage fallback
   * @param {Object} options
   * @param {Buffer} options.buffer - file buffer
   * @param {string} [options.folder='general'] - Cloudinary target folder
   * @param {string} [options.filename] - optional original filename
   * @returns {Promise<Object>} { url, publicId, format, width, height, bytes }
   */
  async uploadImage({ buffer, folder = 'general', filename }) {
    if (!buffer || !Buffer.isBuffer(buffer)) {
      throw AppError.badRequest('File buffer is required for upload');
    }

    // In test environment, provide deterministic mock response to avoid external network calls
    if (env.NODE_ENV === 'test') {
      const mockPublicId = `younora/${folder}/test_${Date.now()}`;
      return {
        url: `https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/image/upload/v1/${mockPublicId}.webp`,
        publicId: mockPublicId,
        format: 'webp',
        width: 800,
        height: 800,
        bytes: buffer.length,
        originalFilename: filename || 'test.jpg',
      };
    }

    // If Cloudinary credentials are mock/default placeholders, immediately use local storage fallback
    const isPlaceholderCloudinary =
      !env.CLOUDINARY_API_KEY ||
      env.CLOUDINARY_API_KEY === '123456789012345' ||
      env.CLOUDINARY_CLOUD_NAME === 'younora-cloud';

    if (isPlaceholderCloudinary) {
      try {
        return await this.saveLocalFile({ buffer, folder, filename });
      } catch (localErr) {
        logger.error({ error: localErr }, 'Local image storage failed');
        throw AppError.internal('Image upload failed, please try again');
      }
    }

    const cleanFolder = `younora/${folder.replace(/^younora\/?/, '')}`;

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: cleanFolder,
          resource_type: 'image',
        },
        async (error, result) => {
          if (error) {
            logger.warn({ error }, 'Cloudinary image upload failed, falling back to local storage');
            try {
              const localRes = await this.saveLocalFile({ buffer, folder, filename });
              return resolve(localRes);
            } catch (localErr) {
              logger.error({ error: localErr }, 'Local fallback storage also failed');
              return reject(AppError.internal('Image upload failed, please try again'));
            }
          }
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            format: result.format,
            width: result.width,
            height: result.height,
            bytes: result.bytes,
            originalFilename: filename || result.original_filename,
          });
        }
      );

      const readableStream = new Readable();
      readableStream.push(buffer);
      readableStream.push(null);
      readableStream.pipe(uploadStream);
    });
  }

  /**
   * Delete an image from Cloudinary or local storage by its publicId
   * @param {string} publicId
   * @returns {Promise<Object>}
   */
  async deleteImage(publicId) {
    if (!publicId || typeof publicId !== 'string') {
      throw AppError.badRequest('Valid publicId is required for image deletion');
    }

    if (env.NODE_ENV === 'test') {
      return { result: 'ok', publicId };
    }

    if (publicId.startsWith('local/')) {
      try {
        const relPath = publicId.replace(/^local\//, '');
        const fullPath = path.join(__dirname, '../../../public/uploads', relPath);
        if (fs.existsSync(fullPath)) {
          await fs.promises.unlink(fullPath);
        }
      } catch (err) {
        logger.warn({ error: err }, 'Could not delete local upload file');
      }
      return { result: 'ok', publicId };
    }

    try {
      const result = await cloudinary.uploader.destroy(publicId);
      return result;
    } catch (err) {
      logger.error({ error: err, publicId }, 'Cloudinary image deletion failed');
      throw AppError.internal('Failed to delete image from storage');
    }
  }
}

module.exports = new UploadService();
