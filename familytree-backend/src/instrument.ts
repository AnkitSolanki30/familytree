// Sentry must be imported before anything else (see main.ts).
import * as dotenv from 'dotenv';
import * as Sentry from '@sentry/nestjs';

dotenv.config();

if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV,
    tracesSampleRate: 0.1,
    sendDefaultPii: false,
  });
}
