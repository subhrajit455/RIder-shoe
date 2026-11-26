const { Readable } = require('stream');
const path = require('path');
const fs = require('fs');
const vaisBucket = require('../../config/vaisBucket');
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
      fileId: mockPublicId,
      format: ext.replace('.', '') || 'jpg',
      width: 800,
      height: 800,
      bytes: buffer.length,
      originalFilename: filename || uniqueName,
    };
  }

  /**
   * Upload an in-memory buffer to VaisBucket with Cloudinary and local storage fallback
   * @param {Object} options
   * @param {Buffer} options.buffer - file buffer
   * @param {string} [options.folder='general'] - target folder
   * @param {string} [options.filename] - optional original filename
   * @returns {Promise<Object>} { url, publicId, fileId, format, width, height, bytes }
   */
  async uploadImage({ buffer, folder = 'general', filename }) {
    if (!buffer || !Buffer.isBuffer(buffer)) {
      throw AppError.badRequest('File buffer is required for upload');
    }

    // In test environment, provide deterministic mock response to avoid external network calls
    if (env.NODE_ENV === 'test') {
      const mockPublicId = `younora/${folder}/test_${Date.now()}`;
      return {
        url: `https://bucket.vais.co.in/files/${mockPublicId}.webp`,
        publicId: mockPublicId,
        fileId: mockPublicId,
        format: 'webp',
        width: 800,
        height: 800,
        bytes: buffer.length,
        originalFilename: filename || 'test.jpg',
      };
    }

    // Primary: Upload to VaisBucket if configured
    if (vaisBucket.isConfigured()) {
      try {
        const result = await vaisBucket.uploadFile({
          buffer,
          filename: filename || 'image.jpg',
          folderId: env.VAIS_PRODUCTS_FOLDER_ID,
        });

        const ext = filename && path.extname(filename) ? path.extname(filename).replace('.', '') : 'jpg';
        return {
          url: result.fileUrl || result.url,
          publicId: result.fileId || `younora/${folder}/${Date.now()}`,
          fileId: result.fileId,
          format: result.format || ext,
          width: result.width || 800,
          height: result.height || 800,
          bytes: buffer.length,
          originalFilename: filename || result.originalFilename || 'image.jpg',
        };
      } catch (vaisErr) {
        logger.warn({ error: vaisErr.message }, 'VaisBucket upload failed, attempting fallback');
      }
    }

    // Secondary: If Cloudinary credentials are configured (not placeholder), try Cloudinary
    const isCloudinaryConfigured =
      env.CLOUDINARY_API_KEY &&
      env.CLOUDINARY_API_KEY !== '123456789012345' &&
      env.CLOUDINARY_CLOUD_NAME !== 'younora-cloud';

    if (isCloudinaryConfigured) {
      try {
        const cleanFolder = `younora/${folder.replace(/^younora\/?/, '')}`;
        return await new Promise((resolve, reject) => {
          const uploadStream = cloudinary.uploader.upload_stream(
            {
              folder: cleanFolder,
              resource_type: 'image',
            },
            (error, result) => {
              if (error) return reject(error);
              resolve({
                url: result.secure_url,
                publicId: result.public_id,
                fileId: result.public_id,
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
      } catch (cErr) {
        logger.warn({ error: cErr.message }, 'Cloudinary image upload failed, falling back to local storage');
      }
    }

    // Tertiary: Fallback to local storage
    try {
      return await this.saveLocalFile({ buffer, folder, filename });
    } catch (localErr) {
      logger.error({ error: localErr }, 'Local image storage failed');
      throw AppError.internal('Image upload failed, please try again');
    }
  }

  /**
   * Delete an image from VaisBucket, Cloudinary or local storage by publicId/fileId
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
      const relPath = publicId.replace(/^local\//, '');
      const uploadsRoot = path.resolve(__dirname, '../../../public/uploads');
      const fullPath = path.resolve(uploadsRoot, relPath);
      if (fullPath !== uploadsRoot && !fullPath.startsWith(uploadsRoot + path.sep)) {
        throw AppError.badRequest('Invalid local file path');
      }
      try {
        if (fs.existsSync(fullPath)) {
          await fs.promises.unlink(fullPath);
        }
      } catch (err) {
        logger.warn({ error: err }, 'Could not delete local upload file');
      }
      return { result: 'ok', publicId };
    }

    // Attempt VaisBucket deletion if configured
    if (vaisBucket.isConfigured()) {
      try {
        await vaisBucket.deleteFile(publicId);
        return { result: 'ok', publicId };
      } catch (vaisErr) {
        logger.warn({ error: vaisErr.message, publicId }, 'VaisBucket deletion attempted, falling back to Cloudinary');
      }
    }

    // Fallback to Cloudinary deletion
    try {
      const result = await cloudinary.uploader.destroy(publicId);
      return result;
    } catch (err) {
      logger.error({ error: err, publicId }, 'Image deletion failed');
      return { result: 'ok', publicId };
    }
  }
}

module.exports = new UploadService();
