import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { startTestApp, stopTestApp } from './testApp';

describe('Health (API)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startTestApp();
  });

  afterAll(async () => {
    await stopTestApp(app);
  });

  it('GET /api/health reports service and database up', async () => {
    const res = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(res.body.msg).toBe('Service is running.');
    expect(res.body.data).toMatchObject({ status: 'ok', db: 'up' });
  });

  it('unknown routes return { error, message } with 404', async () => {
    const res = await request(app.getHttpServer()).get('/api/does-not-exist').expect(404);
    expect(res.body).toEqual({ error: expect.any(String), message: expect.any(String) });
  });

  it('sets security headers', async () => {
    const res = await request(app.getHttpServer()).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
