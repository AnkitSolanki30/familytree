// Runs before each test file: point the app at the in-memory database.
process.env.NODE_ENV = 'test';
process.env.MONGO_URL = process.env.MONGO_URL_TEST;
process.env.JWT_SECRET = 'test-secret-for-api-tests-only';
process.env.EXPOSE_DEV_CODES = 'true';
process.env.EMAIL_PROVIDER = 'console';
process.env.SMS_PROVIDER = 'console';
process.env.ATTEMPT_LIMIT_MAX = '100000'; // the limit has its own tests (attemptLimit.e2e-spec.ts)
