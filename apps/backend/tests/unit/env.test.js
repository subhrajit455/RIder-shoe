const { parseEnv } = require('../../src/config/env');

describe('Config: env.js', () => {
  const validBaseEnv = {
    NODE_ENV: 'test',
    PORT: '5001',
    API_PREFIX: '/api/v1',
    CORS_ORIGIN: 'http://localhost:3000',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/younora_test',
    LOG_LEVEL: 'silent',
    RATE_LIMIT_WINDOW_MS: '60000',
    RATE_LIMIT_MAX: '50',
  };

  test('parses valid environment variables correctly', () => {
    const config = parseEnv(validBaseEnv);
    expect(config.NODE_ENV).toBe('test');
    expect(config.PORT).toBe(5001);
    expect(config.MONGODB_URI).toBe('mongodb://127.0.0.1:27017/younora_test');
    expect(config.RATE_LIMIT_MAX).toBe(50);
  });

  test('applies sensible defaults when optional vars are omitted', () => {
    const minimalEnv = {
      MONGODB_URI: 'mongodb://127.0.0.1:27017/younora_test',
    };
    const config = parseEnv(minimalEnv);
    expect(config.PORT).toBe(5000);
    expect(config.API_PREFIX).toBe('/api/v1');
    expect(config.NODE_ENV).toBe('development');
  });

  test('throws descriptive error when MONGODB_URI is missing', () => {
    const invalidEnv = { ...validBaseEnv };
    delete invalidEnv.MONGODB_URI;

    expect(() => parseEnv(invalidEnv)).toThrow(/MONGODB_URI is required/);
  });

  test('throws descriptive error when MONGODB_URI has invalid protocol', () => {
    const invalidEnv = {
      ...validBaseEnv,
      MONGODB_URI: 'postgres://localhost:5432/db',
    };

    expect(() => parseEnv(invalidEnv)).toThrow(/MONGODB_URI must start with mongodb:\/\/ or mongodb\+srv:\/\//);
  });

  test('parses string boolean feature flags accurately ("false" -> false, "true" -> true)', () => {
    const disabled = parseEnv({
      ...validBaseEnv,
      ENABLE_THIRD_PARTY_SHIPPING: 'false',
      ENABLE_RESELLING: 'false',
    });
    expect(disabled.ENABLE_THIRD_PARTY_SHIPPING).toBe(false);
    expect(disabled.ENABLE_RESELLING).toBe(false);

    const enabled = parseEnv({
      ...validBaseEnv,
      ENABLE_THIRD_PARTY_SHIPPING: 'true',
      ENABLE_RESELLING: 'true',
    });
    expect(enabled.ENABLE_THIRD_PARTY_SHIPPING).toBe(true);
    expect(enabled.ENABLE_RESELLING).toBe(true);
  });

  test('passes production security check without Cloudinary or BigShip secrets when third-party shipping is false', () => {
    const prodConfig = parseEnv({
      ...validBaseEnv,
      NODE_ENV: 'production',
      JWT_ACCESS_SECRET: 'prod-access-secret-with-more-than-32-characters',
      JWT_REFRESH_SECRET: 'prod-refresh-secret-with-more-than-32-characters',
      SUPER_ADMIN_PASSWORD: 'StrongProdPassword!2026',
      RAZORPAY_KEY_SECRET: 'rzp_live_secret_value',
      RAZORPAY_WEBHOOK_SECRET: 'rzp_live_webhook_secret_value',
      ENABLE_THIRD_PARTY_SHIPPING: 'false',
      ENABLE_RESELLING: 'false',
    });
    expect(prodConfig.NODE_ENV).toBe('production');
    expect(prodConfig.ENABLE_THIRD_PARTY_SHIPPING).toBe(false);
    expect(prodConfig.ENABLE_RESELLING).toBe(false);
  });
});

