import { INestApplication } from '@nestjs/common';
import config from '../src/config/config';
import AttemptLimitModel from '../src/shared/attemptLimit/attemptLimit.model';
import { clientIp } from '../src/shared/attemptLimit/clientIp';
import { api, createEmailUser } from './helpers';
import { clearDatabase, startTestApp, stopTestApp } from './testApp';

// docs/features/01-authentication.md — 5 tries per device in 10 minutes, then a 10-minute wait
describe('Sign-in attempt limit (API)', () => {
  let app: INestApplication;
  const normalMax = config.attemptLimit.max;
  let ipCounter = 0;
  /** Each test uses its own device address. */
  const nextIp = () => `203.0.113.${(ipCounter += 1)}`;

  beforeAll(async () => {
    app = await startTestApp();
  });
  beforeEach(async () => {
    await clearDatabase();
    config.attemptLimit.max = 5;
  });
  afterAll(async () => {
    config.attemptLimit.max = normalMax;
    await stopTestApp(app);
  });

  const from = (ip: string) => ({
    login: (password = 'Wrong2026') =>
      api(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ email: 'arjun@example.com', password }),
    adminLogin: () =>
      api(app).post('/api/admin/auth/login').set('X-Forwarded-For', ip).send({ email: 'arjun@example.com', password: 'Family2026' }),
    requestLogin: () =>
      api(app)
        .post('/api/auth/access-request')
        .set('X-Forwarded-For', ip)
        .send({ name: 'Priya', email: `p${Date.now()}${Math.random()}@example.com`, phone: '9876543210' }),
    passwordHelp: () => api(app).post('/api/auth/password-help').set('X-Forwarded-For', ip).send({ email: 'arjun@example.com' }),
    google: () => api(app).post('/api/auth/google').set('X-Forwarded-For', ip).send({ idToken: 'x' }),
  });

  it('5 tries are allowed, right or wrong; the 6th blocks that device', async () => {
    await createEmailUser('arjun@example.com', 'Family2026');
    const device = from(nextIp());
    await device.login().expect(401);
    await device.login('Family2026').expect(200);
    await device.login().expect(401);
    await device.login().expect(401);
    await device.login('Family2026').expect(200);
    const blocked = await device.login('Family2026').expect(429);
    expect(blocked.body).toEqual({
      error: 'Too Many Requests',
      message: 'Too many attempts from this device. Please wait 10 minutes and try again.',
    });
  });

  it('one counter for sign-in, admin sign-in, request login, password help and Google; a block stops them all', async () => {
    await createEmailUser('arjun@example.com', 'Family2026');
    const device = from(nextIp());
    await device.login('Family2026').expect(200);
    await device.adminLogin().expect(401);
    await device.requestLogin().expect(201);
    await device.passwordHelp().expect(200);
    expect((await device.google()).status).not.toBe(429); // Google is not set up in tests
    // 6th: blocked everywhere
    await device.passwordHelp().expect(429);
    await device.login('Family2026').expect(429);
    await device.adminLogin().expect(429);
    await device.requestLogin().expect(429);
    await device.google().expect(429);
  });

  it('other devices are not affected', async () => {
    await createEmailUser('arjun@example.com', 'Family2026');
    const busy = from(nextIp());
    for (let i = 0; i < 6; i += 1) await busy.login();
    await busy.login('Family2026').expect(429);
    await from(nextIp()).login('Family2026').expect(200);
  });

  it('the block lasts 10 minutes and trying again does not extend it; then 5 fresh tries', async () => {
    await createEmailUser('arjun@example.com', 'Family2026');
    const ip = nextIp();
    const device = from(ip);
    for (let i = 0; i < 5; i += 1) await device.login().expect(401);
    await device.login().expect(429);
    const first = (await AttemptLimitModel.findOne({ key: ip }).lean()).blockedUntil;
    await device.login().expect(429);
    expect((await AttemptLimitModel.findOne({ key: ip }).lean()).blockedUntil).toEqual(first);

    // 9 minutes later: still blocked, 1 minute left
    await AttemptLimitModel.updateOne({ key: ip }, { $set: { blockedUntil: new Date(Date.now() + 50_000) } });
    expect((await device.login().expect(429)).body.message).toMatch(/wait 1 minute and/);

    // Block over
    await AttemptLimitModel.updateOne({ key: ip }, { $set: { blockedUntil: new Date(Date.now() - 1000) } });
    for (let i = 0; i < 4; i += 1) await device.login().expect(401);
    await device.login('Family2026').expect(200);
    await device.login('Family2026').expect(429);
  });

  it('tries older than 10 minutes no longer count', async () => {
    await createEmailUser('arjun@example.com', 'Family2026');
    const ip = nextIp();
    const device = from(ip);
    for (let i = 0; i < 5; i += 1) await device.login().expect(401);
    const old = new Date(Date.now() - 11 * 60 * 1000);
    await AttemptLimitModel.updateOne({ key: ip }, { $set: { hits: [old, old, old, old] } });
    // Only this new try is inside the window
    await device.login('Family2026').expect(200);
    expect((await AttemptLimitModel.findOne({ key: ip }).lean()).hits).toHaveLength(1);
  });

  it('many tries at the same moment still let only 5 through', async () => {
    await createEmailUser('arjun@example.com', 'Family2026');
    const device = from(nextIp());
    const results = await Promise.all(Array.from({ length: 10 }, () => device.login()));
    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 401)).toHaveLength(5);
    expect(statuses.filter((s) => s === 429)).toHaveLength(5);
  });

  it('other routes are never limited', async () => {
    const device = from(nextIp());
    for (let i = 0; i < 6; i += 1) await device.login();
    await api(app).get('/api/health').expect(200);
    await api(app).post('/api/auth/otp/request').set('X-Forwarded-For', '203.0.113.250').send({ phone: '9876500001' }).expect(200);
  });

  it('0 turns the limit off', async () => {
    config.attemptLimit.max = 0;
    const device = from(nextIp());
    for (let i = 0; i < 8; i += 1) await device.login().expect(401);
  });

  describe('which address is the device', () => {
    it('the left-most valid address in X-Forwarded-For, else the connection address', () => {
      expect(clientIp({ headers: { 'x-forwarded-for': '198.51.100.7, 10.0.0.1, 172.16.0.9' }, ip: '10.0.0.2' })).toBe('198.51.100.7');
      expect(clientIp({ headers: { 'x-forwarded-for': 'garbage, 198.51.100.8' }, ip: '10.0.0.2' })).toBe('198.51.100.8');
      expect(clientIp({ headers: { 'x-forwarded-for': ['2001:db8::1', '10.0.0.1'] } })).toBe('2001:db8::1');
      expect(clientIp({ headers: {}, ip: '::ffff:127.0.0.1' })).toBe('127.0.0.1');
      expect(clientIp({ headers: {}, socket: { remoteAddress: '::1' } })).toBe('::1');
      expect(clientIp({})).toBe('unknown');
    });
  });
});
