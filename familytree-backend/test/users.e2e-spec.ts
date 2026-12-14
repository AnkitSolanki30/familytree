import { INestApplication } from '@nestjs/common';
import UserModel from '../src/modules/user/model/user.model';
import { allowOtpResend, api, asUser, createTree, signUp } from './helpers';
import { clearDatabase, startTestApp, stopTestApp } from './testApp';

describe('My account (API)', () => {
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

  it('GET /users/me returns profile and my trees (sorted, with role and permissions)', async () => {
    const user = await signUp(app, 'Arjun');
    await createTree(app, user, 'Zeta Tree');
    await createTree(app, user, 'Alpha Tree');
    const res = await asUser(app, user).get('/api/users/me').expect(200);
    expect(res.body.data.user).toMatchObject({ name: 'Arjun', timeZone: 'Asia/Kolkata', language: 'en' });
    expect(res.body.data.user.phoneMasked).toMatch(/^\+91 \d\dxxx xx\d{3}$/);
    expect(res.body.data.trees.map((t) => t.name)).toEqual(['Alpha Tree', 'Zeta Tree']);
    expect(res.body.data.trees[0].role).toBe('OWNER');
    expect(res.body.data.trees[0].permissions).toContain('tree.delete');
  });

  it('PUT /users/me updates allowed fields and validates them', async () => {
    const user = await signUp(app);
    const res = await asUser(app, user)
      .put('/api/users/me')
      .send({ name: ' Arjun  S ', timeZone: 'Europe/London', language: 'hi', dateFormat: 'DD-MM-YYYY' })
      .expect(200);
    expect(res.body.data).toMatchObject({ name: 'Arjun S', timeZone: 'Europe/London', language: 'hi', dateFormat: 'DD-MM-YYYY' });
    expect((await asUser(app, user).put('/api/users/me').send({ timeZone: 'Mars/Base' }).expect(400)).body.message).toMatch(/time zone/);
    await asUser(app, user).put('/api/users/me').send({ name: 'A' }).expect(400);
    await asUser(app, user).put('/api/users/me').send({ language: 'fr' }).expect(400);
    // fields that are not allowed are refused, not silently saved
    await asUser(app, user).put('/api/users/me').send({ status: 'active', userType: 'ADMIN' }).expect(400);
  });

  it('saves and resumes onboarding progress; tree must be mine', async () => {
    const user = await signUp(app);
    const other = await signUp(app, 'Other');
    const treeId = await createTree(app, user);
    const otherTree = await createTree(app, other, 'Other Tree');
    await asUser(app, user).put('/api/users/me/onboarding').send({ step: 2, treeId }).expect(200);
    const me = await asUser(app, user).get('/api/users/me').expect(200);
    expect(me.body.data.user.onboarding).toMatchObject({ step: 2, treeId, completed: false });
    await asUser(app, user).put('/api/users/me/onboarding').send({ treeId: otherTree }).expect(403);
    await asUser(app, user).put('/api/users/me/onboarding').send({ step: 9 }).expect(400);
  });

  it('DELETE /users/me needs "DELETE" and schedules deletion; signing in again cancels it', async () => {
    const user = await signUp(app);
    await asUser(app, user).delete('/api/users/me').send({ confirm: 'yes' }).expect(400);
    const res = await asUser(app, user).delete('/api/users/me').send({ confirm: 'DELETE' }).expect(200);
    expect(res.body.data.status).toBe('pendingDeletion');
    await allowOtpResend(user.phone);
    const sent = await api(app).post('/api/auth/otp/request').send({ phone: user.phone }).expect(200);
    const signIn = await api(app).post('/api/auth/otp/verify').send({ phone: user.phone, otp: sent.body.data.devCode }).expect(200);
    expect(signIn.body.msg).toMatch(/deletion has been cancelled/);
    expect((await UserModel.findById(user.userId).lean()).status).toBe('active');
  });
});
