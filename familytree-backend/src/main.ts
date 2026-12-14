import './instrument';
import config from './config/config';
import { createApp } from './app';
import { runBoot } from './boot';

async function bootstrap() {
  await runBoot();
  const app = await createApp();
  await app.listen(config.port);
  // eslint-disable-next-line no-console
  console.log(`[api] FamilyTree API listening on http://localhost:${config.port}/api`);
}

bootstrap().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('[api] failed to start:', error.message);
  process.exit(1);
});
