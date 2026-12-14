// Sentry must be imported before anything else (see main.ts).
import * as dotenv from 'dotenv';
import * as Sentry from '@sentry/nestjs';

dotenv.config();

if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV,
    tracesSampleRate: 0.1,
    // Sentry 11 collects everything unless told otherwise. Family data (names, phones, codes)
    // must not leave the app, so collect nothing personal: no bodies, cookies, user info,
    // auth headers, query values, database queries or local variables.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { deny: ['authorization', 'cookie', 'set-cookie', 'x-tree-id', 'forwarded', '-ip', 'remote-', 'via', '-user'] },
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      stackFrameVariables: false,
    },
  });
}
