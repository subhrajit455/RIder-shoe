
const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');

// Load the backend .env file in all environments.
// Existing system/PM2 environment variables take precedence.
const envPath = path.resolve(__dirname, '../../.env');

const dotenvResult = dotenv.config({
  path: envPath,
  override: false,
});

if (dotenvResult.error && process.env.NODE_ENV !== 'test') {
  throw new Error(
    `Failed to load environment file: ${envPath}. ${dotenvResult.error.message}`
  );
}

if (process.env.NODE_ENV === 'test' && !process.env.MONGODB_URI) {
  process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/rider_test';
}
const envBoolean = (defaultValue = false) =>
  z.preprocess(val => {
    if (typeof val === 'boolean') return val;
    if (typeof val === 'string') {
      const normalized = val.trim().toLowerCase();
      if (['true', '1', 'yes'].includes(normalized)) return true;
      if (['false', '0', 'no', ''].includes(normalized)) return false;
    }
    return val;
  }, z.boolean().default(defaultValue));
  
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  API_PREFIX: z.string().default('/api/v1'),
  CORS_ORIGIN: z.string().default('http://localhost:3000,http://localhost:5173'),
  MONGODB_URI: z
    .string({ required_error: 'MONGODB_URI is required' })
    .min(1, 'MONGODB_URI is required')
    .refine(
      val => val.startsWith('mongodb://') || val.startsWith('mongodb+srv://'),
      'MONGODB_URI must start with mongodb:// or mongodb+srv://'
    ),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(1000),

  // Auth & Security
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters').default('younora-super-secret-access-token-key-32chars-min!'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters').default('younora-super-secret-refresh-token-key-32chars-min!'),
  JWT_ACCESS_EXPIRY: z.string().default('15m'),
  JWT_REFRESH_EXPIRY: z.string().default('7d'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(12).default(12),
  MAX_LOGIN_ATTEMPTS: z.coerce.number().int().positive().default(5),
  LOCKOUT_TIME_MS: z.coerce.number().int().positive().default(900000),

  // Super Admin Seed
  SUPER_ADMIN_NAME: z.string().default('Super Admin'),
  SUPER_ADMIN_EMAIL: z.string().email().default('admin@younora.com'),
  SUPER_ADMIN_PASSWORD: z.string().min(8).default('SuperAdmin@123456'),

  // Mailer & Communication
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  EMAIL_FROM: z.string().default('Rider Shoe and Fashion <noreply@ridershoeandfashion.com>'),
  STOREFRONT_URL: z.string().default('http://localhost:3000'),

  // Feature Flags (disabled by default for Rider Shoe and Fashion)
  ENABLE_THIRD_PARTY_SHIPPING: envBoolean(false),
  ENABLE_RESELLING: envBoolean(false),

  // Media Storage (VaisBucket)
  VAIS_BUCKET_API_KEY: z.string().default(''),
  VAIS_BUCKET_BASE_URL: z.string().default('https://apibucket.vais.co.in/api/v1/user'),
  VAIS_PRODUCTS_FOLDER_ID: z.string().default(''),
  UPLOAD_MAX_FILE_SIZE_BYTES: z.coerce.number().int().positive().default(5 * 1024 * 1024),

  // Payments & Razorpay
  RAZORPAY_KEY_ID: z.string().default('rzp_test_placeholder'),
  RAZORPAY_KEY_SECRET: z.string().default('placeholder_secret'),
  RAZORPAY_WEBHOOK_SECRET: z.string().default('placeholder_webhook_secret'),

  // Shipping & Bigship
  BIGSHIP_API_URL: z.string().default('https://api.bigship.direct/'),
  BIGSHIP_BASE_URL: z.string().default('https://api.bigship.direct/'),
  BIGSHIP_USER_NAME: z.string().default(''),
  BIGSHIP_USERNAME: z.string().optional(),
  BIGSHIP_PASSWORD: z.string().default(''),
  BIGSHIP_ACCESS_KEY: z.string().default(''),
  BIGSHIP_WEBHOOK_SECRET: z.string().default('placeholder_bigship_webhook_secret'),
  BIGSHIP_DEFAULT_WAREHOUSE_ID: z.coerce.number().optional().default(4074),
  BIGSHIP_DEFAULT_WAREHOUSE_PINCODE: z.string().optional().default('110001'),
  BIGSHIP_DEFAULT_RISK_TYPE_ID: z.coerce.number().optional().default(2),
  BIGSHIP_TEST_PHONE: z.string().optional().default('9999999999'),
  BIGSHIP_TEST_WAREHOUSE_STATE: z.string().optional().default('Delhi'),
  BIGSHIP_TEST_WAREHOUSE_CITY: z.string().optional().default('Delhi'),
  BIGSHIP_TEST_WAREHOUSE_PINCODE: z.string().optional().default('110001'),
  BIGSHIP_TEST_DEST_CITY: z.string().optional().default('Mumbai'),
  BIGSHIP_TEST_DEST_STATE: z.string().optional().default('Maharashtra'),
  BIGSHIP_TEST_DEST_PINCODE: z.string().optional().default('400001'),
  BIGSHIP_SANDBOX_STRICT_MODE: envBoolean(true).optional(),
});

function parseEnv(envSource = process.env) {
  const result = envSchema.safeParse(envSource);

  if (!result.success) {
    const errorDetails = result.error.issues
      .map(issue => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');

    throw new Error(`Environment validation failed:\n${errorDetails}`);
  }

  if (result.data.NODE_ENV === 'production') {
    const insecureDefaults = [
      ['JWT_ACCESS_SECRET', 'younora-super-secret-access-token-key-32chars-min!'],
      ['JWT_REFRESH_SECRET', 'younora-super-secret-refresh-token-key-32chars-min!'],
      ['SUPER_ADMIN_PASSWORD', 'SuperAdmin@123456'],
      ['RAZORPAY_KEY_SECRET', 'placeholder_secret'],
      ['RAZORPAY_WEBHOOK_SECRET', 'placeholder_webhook_secret'],
      ...(result.data.ENABLE_THIRD_PARTY_SHIPPING
        ? [['BIGSHIP_WEBHOOK_SECRET', 'placeholder_bigship_webhook_secret']]
        : []),
    ];

    const invalidProdVars = insecureDefaults
      .filter(([key, defaultValue]) => {
        const actualValue = envSource[key];
        return (
          !actualValue ||
          actualValue === defaultValue ||
          result.data[key] === defaultValue
        );
      })
      .map(([key]) =>
        `  - ${key}: must be explicitly set to a strong non-default value in production`
      );

    if (invalidProdVars.length > 0) {
      throw new Error(
        `Production environment security check failed:\n${invalidProdVars.join('\n')}`
      );
    }
  }

  return Object.freeze(result.data);
}

const env = parseEnv(process.env);

/**
 * Returns true only when third-party courier shipping (BigShip) is enabled.
 * Respects explicit runtime env overrides (useful in tests) and defaults to
 * false in development/staging/production.
 */
function isThirdPartyShippingEnabled() {
  if (process.env.ENABLE_THIRD_PARTY_SHIPPING === 'true') return true;
  if (process.env.ENABLE_THIRD_PARTY_SHIPPING === 'false') return false;
  return Boolean(env.ENABLE_THIRD_PARTY_SHIPPING || env.NODE_ENV === 'test');
}

module.exports = {
  env,
  parseEnv,
  envSchema,
  isThirdPartyShippingEnabled,
};
