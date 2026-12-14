import config from '../config/config';

/** Stops the server early when required settings are missing or unsafe. */
export default async function checkEnv(): Promise<void> {
  if (!config.jwtSecret || config.jwtSecret === 'change-me') {
    if (config.env === 'production') {
      throw new Error('JWT_SECRET must be set to a long random value in production.');
    }
    // eslint-disable-next-line no-console
    console.warn('[boot] JWT_SECRET is not set; using an insecure development secret.');
    config.jwtSecret = 'dev-only-insecure-secret';
  }
  if (config.env === 'production' && config.exposeDevCodes) {
    throw new Error('EXPOSE_DEV_CODES must not be true in production.');
  }
}
