const crypto = require('crypto');

/**
 * Hash raw token string using SHA-256 for secure DB persistence
 * @param {string} token
 * @returns {string} hex digest
 */
function hashToken(token) {
  if (!token || typeof token !== 'string') {
    throw new TypeError('Token must be a non-empty string');
  }
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Generate cryptographically secure random token string
 * @param {number} bytes
 * @returns {string} hex string
 */
function generateRandomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Generate a UUID v4 string for token family tracking
 * @returns {string}
 */
function generateTokenFamily() {
  return crypto.randomUUID();
}

function getDerivedKey(secret = null) {
  const source = secret || process.env.JWT_ACCESS_SECRET || (
    process.env.NODE_ENV === 'production' ? null : 'younora-default-encryption-key-32bytes!'
  );
  if (!source) {
    throw new Error('Encryption key source (JWT_ACCESS_SECRET) must be configured in production');
  }
  return crypto.createHash('sha256').update(source).digest();
}

/**
 * Encrypts an arbitrary object into an AES-256-GCM envelope
 * @param {any} data
 * @param {string} [secret]
 * @returns {{ iv: string, tag: string, content: string }|null}
 */
function encryptJson(data, secret = null) {
  if (data === null || data === undefined) return null;
  const key = getDerivedKey(secret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  const text = JSON.stringify(data);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag().toString('hex');

  return {
    iv: iv.toString('hex'),
    tag,
    content: encrypted,
  };
}

/**
 * Decrypts an AES-256-GCM envelope back to original data
 * @param {{ iv: string, tag: string, content: string }} envelope
 * @param {string} [secret]
 * @returns {any}
 */
function decryptJson(envelope, secret = null) {
  if (!envelope || !envelope.iv || !envelope.tag || !envelope.content) {
    return null;
  }
  const key = getDerivedKey(secret);
  const iv = Buffer.from(envelope.iv, 'hex');
  const tag = Buffer.from(envelope.tag, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);

  let decrypted = decipher.update(envelope.content, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return JSON.parse(decrypted);
}

/**
 * Masks sensitive payout details for safe staff display
 * @param {Object} details
 * @returns {Object}
 */
function maskPayoutDetails(details) {
  if (!details || typeof details !== 'object') return {};
  const masked = { ...details };

  if (masked.accountNumber) {
    const acc = String(masked.accountNumber);
    masked.accountNumber = acc.length > 4 ? `******${acc.slice(-4)}` : '****';
  }
  if (masked.panNumber) {
    const pan = String(masked.panNumber);
    masked.panNumber = pan.length > 4 ? `${pan.slice(0, 2)}******${pan.slice(-2)}` : '****';
  }
  if (masked.upiId) {
    const parts = String(masked.upiId).split('@');
    if (parts.length === 2) {
      const user = parts[0];
      const maskedUser = user.length > 2 ? `${user.slice(0, 2)}***` : '***';
      masked.upiId = `${maskedUser}@${parts[1]}`;
    }
  }

  return masked;
}

module.exports = {
  hashToken,
  generateRandomToken,
  generateTokenFamily,
  encryptJson,
  decryptJson,
  maskPayoutDetails,
};

