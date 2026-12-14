// Goes to familytree-backend/test/__feature__.e2e-spec.ts
// One describe per endpoint; one it() per acceptance criterion in docs/features/<NN>-__feature__.md.
// Always test: success, validation error (400), no token (401), wrong role (403), other tree's data (404).
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { clearDatabase, startTestApp, stopTestApp } from './testApp';

describe('__Feature__ (API)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startTestApp();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  afterAll(async () => {
    await stopTestApp(app);
  });

  it('rejects requests without a token', async () => {
    await request(app.getHttpServer()).get('/api/__route__').expect(401);
  });
});
