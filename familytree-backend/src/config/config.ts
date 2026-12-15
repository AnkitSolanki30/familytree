import * as dotenv from 'dotenv';

dotenv.config();

const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 4000,
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5175,http://localhost:5176').split(',').map((o) => o.trim()),
  webAppUrl: process.env.WEB_APP_URL || 'http://localhost:5175',
  mongo: {
    url: process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/familytree',
  },
  saltRounds: 10,
  jwtSecret: process.env.JWT_SECRET,
  jwt: {
    shortExpiry: '1d' as const,
    longExpiry: '30d' as const,
  },
  pagination: {
    size: 25,
    maxSize: 100,
  },
  messaging: {
    emailProvider: process.env.EMAIL_PROVIDER || 'console',
    smsProvider: process.env.SMS_PROVIDER || 'console',
    sendgridKey: process.env.SENDGRID_API_KEY,
    sendgridFrom: process.env.SENDGRID_MAIL || 'no-reply@example.com',
  },
  googleClientId: process.env.GOOGLE_CLIENT_ID,
  // The first super admin, created at start-up when no account has this email yet.
  superAdmin: {
    email: (process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase(),
    password: process.env.SUPER_ADMIN_PASSWORD || '',
    name: (process.env.SUPER_ADMIN_NAME || 'Super admin').trim(),
  },
  exposeDevCodes: process.env.EXPOSE_DEV_CODES === 'true',
  limits: {
    freePeoplePerTree: 250,
    freeStorageBytes: 2 * 1024 * 1024 * 1024,
  },
};

export default config;
