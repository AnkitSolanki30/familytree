export default async function globalTeardown() {
  await (global as any).__MONGO__?.stop();
}
