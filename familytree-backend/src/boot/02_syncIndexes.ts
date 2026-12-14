import mongoose from 'mongoose';

/** Builds indexes declared on every registered model (safe to run on each start). */
export default async function syncIndexes(): Promise<void> {
  const models = Object.values(mongoose.models);
  for (const model of models) {
    await model.syncIndexes();
  }
}
