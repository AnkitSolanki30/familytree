import mongoose from 'mongoose';
import config from '../config/config';

/** Connects Mongoose once. Models are imported directly by services. */
export default async function initDb(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;
  mongoose.set('strictQuery', true);
  await mongoose.connect(config.mongo.url);
  if (config.env !== 'test') {
    // eslint-disable-next-line no-console
    console.log(`[boot] MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
  }
}
