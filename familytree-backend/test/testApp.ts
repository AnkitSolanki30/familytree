import { INestApplication } from '@nestjs/common';
import mongoose from 'mongoose';
import { createApp } from '../src/app';
import { runBoot } from '../src/boot';

/** Boots the real app (same globals as production) against the in-memory database. */
export async function startTestApp(): Promise<INestApplication> {
  await runBoot();
  const app = await createApp();
  await app.init();
  return app;
}

/** Empties every collection so each test file starts clean. */
export async function clearDatabase(): Promise<void> {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

export async function stopTestApp(app: INestApplication): Promise<void> {
  await app?.close();
  await mongoose.disconnect();
}
