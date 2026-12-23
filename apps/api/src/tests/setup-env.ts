import '../config/load-env.js';

const testUrl = process.env.TEST_DATABASE_URL;
// The suite truncates tables, so refuse anything that is not clearly a test database.
if (!testUrl || !new URL(testUrl).pathname.endsWith('_test')) {
  throw new Error('TEST_DATABASE_URL must be set in .env and name a database ending in _test');
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testUrl;
process.env.APP_URL = 'http://localhost:3000';
process.env.COOKIE_DOMAIN = 'localhost';
process.env.SMTP_URL = '';
process.env.JWT_ACCESS_SECRET = 'test_jwt_access_secret_minimum_32_characters_long';
process.env.REFRESH_TOKEN_PEPPER = 'test_refresh_token_pepper_minimum_32_characters';
process.env.CSRF_SECRET = 'test_csrf_secret_minimum_32_characters_long_123';
process.env.REQUIRE_ADMIN_2FA = 'false';
process.env.RAZORPAY_KEY_SECRET = 'test_key_secret_123';
process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret_123';
