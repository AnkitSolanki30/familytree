import { MongoMemoryServer } from 'mongodb-memory-server';

/** Starts one in-memory MongoDB for the whole API test run. */
export default async function globalSetup() {
  const mongo = await MongoMemoryServer.create();
  (global as any).__MONGO__ = mongo;
  process.env.MONGO_URL_TEST = mongo.getUri('familytree_test');
}
