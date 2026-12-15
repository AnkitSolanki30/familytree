import { INestApplication } from '@nestjs/common';
import AdminAuditLogModel from '../src/modules/admin/model/adminAuditLog.model';
import PasswordResetRequestModel from '../src/modules/auth/model/passwordResetRequest.model';
import UserModel, { ADMIN_ROLE } from '../src/modules/user/model/user.model';
import { api, createAdmin, createEmailUser, TestAdmin } from './helpers';
import { clearDatabase, startTestApp, stopTestApp } from './testApp';

// docs/features/01-authentication.md — forgot password: a super admin sets a temporary password
describe('Forgot password through the admin (API)', () => {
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

  const as = (admin: TestAdmin) => ({
    get: (url: string) => api(app).get(url).set('Authorization', admin.token),
    post: (url: string) => api(app).post(url).set('Authorization', admin.token),
  });
  const askForHelp = (email: string) => api(app).post('/api/auth/password-help').send({ email });
  const login = (email: string, password: string) => api(app).post('/api/auth/login').send({ email, password });
  const SAME_ANSWER = 'If an account uses this email, our admin will set a temporary password and share it with you.';

  describe('asking for help', () => {
    it('always answers the same, and only queues a request for an active family account', async () => {
      await createEmailUser('arjun@example.com');
      await createEmailUser('blocked@example.com', 'Family2026', { status: 'blocked' });
      const admin = await createAdmin(app);

      for (const email of ['Arjun@Example.com', 'nobody@example.com', 'blocked@example.com', admin.email]) {
        const res = await askForHelp(email).expect(200);
        expect(res.body).toEqual({ msg: SAME_ANSWER, data: {} });
      }
      const requests = await PasswordResetRequestModel.find().lean();
      expect(requests).toHaveLength(1);
      expect(requests[0]).toMatchObject({ email: 'arjun@example.com', status: 'pending' });
    });

    it('asking again while one is waiting does not add a second request, even at the same moment', async () => {
      await createEmailUser('arjun@example.com');
      await Promise.all([askForHelp('arjun@example.com'), askForHelp('arjun@example.com'), askForHelp('arjun@example.com')]);
      await askForHelp('arjun@example.com').expect(200);
      expect(await PasswordResetRequestModel.countDocuments()).toBe(1);
    });

    it('checks the email', async () => {
      expect((await askForHelp('not-an-email').expect(400)).body.message).toBeTruthy();
      await api(app).post('/api/auth/password-help').send({}).expect(400);
    });
  });

  describe('admin queue', () => {
    it('lists waiting requests with the person, and counts each status', async () => {
      const admin = await createAdmin(app);
      await createEmailUser('arjun@example.com');
      await createEmailUser('priya@example.com', 'Family2026', { name: 'Priya Patel' });
      await askForHelp('arjun@example.com');
      await askForHelp('priya@example.com');

      const res = await as(admin).get('/api/admin/password-resets').expect(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data[0].user).toMatchObject({ name: 'Priya Patel', email: 'priya@example.com' });
      expect(res.body.meta.summary).toEqual({ pending: 2, done: 0, dismissed: 0 });

      const search = await as(admin).get('/api/admin/password-resets?search=priya').expect(200);
      expect(search.body.data.map((r) => r.email)).toEqual(['priya@example.com']);
      await as(admin).get('/api/admin/password-resets?status=everything').expect(400);
      expect((await as(admin).get('/api/admin/dashboard').expect(200)).body.data.attention.pendingPasswordResets).toBe(2);
    });

    it('set temporary password: shown once, the old password stops working, and they must choose a new one', async () => {
      const admin = await createAdmin(app);
      const userId = await createEmailUser('arjun@example.com', 'Family2026');
      await askForHelp('arjun@example.com');
      const request = await PasswordResetRequestModel.findOne().lean();

      const res = await as(admin).post(`/api/admin/password-resets/${request._id}/temp-password`).expect(200);
      const { tempPassword, tempPasswordExpiresAt } = res.body.data;
      expect(tempPassword).toMatch(/^[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/);
      expect(new Date(tempPasswordExpiresAt).getTime()).toBeGreaterThan(Date.now() + 6 * 86_400_000);

      await login('arjun@example.com', 'Family2026').expect(401);
      const signedIn = await login('arjun@example.com', tempPassword).expect(200);
      expect(signedIn.body.data.user.mustChangePassword).toBe(true);

      const handled = await PasswordResetRequestModel.findById(request._id).lean();
      expect(handled).toMatchObject({ status: 'done' });
      expect(String(handled.handledBy)).toBe(admin.userId);
      const audit = await AdminAuditLogModel.findOne({ action: 'user.temp_password_issued' }).lean();
      expect(audit.details).toMatchObject({ email: 'arjun@example.com', passwordResetId: String(request._id) });
      // The password itself is never stored in the audit log
      expect(JSON.stringify(audit)).not.toContain(tempPassword);
      expect((await UserModel.findById(userId).lean()).mustChangePassword).toBe(true);

      // Handled once only
      expect((await as(admin).post(`/api/admin/password-resets/${request._id}/temp-password`).expect(409)).body.message).toMatch(/already been handled/);
    });

    it('a temporary password from the Users page also closes a waiting request', async () => {
      const admin = await createAdmin(app);
      const userId = await createEmailUser('arjun@example.com');
      await askForHelp('arjun@example.com');
      await as(admin).post(`/api/admin/users/${userId}/temp-password`).expect(200);
      expect(await PasswordResetRequestModel.findOne().lean()).toMatchObject({ status: 'done' });
    });

    it('dismiss leaves the password alone and is written to the audit log', async () => {
      const admin = await createAdmin(app);
      await createEmailUser('arjun@example.com', 'Family2026');
      await askForHelp('arjun@example.com');
      const request = await PasswordResetRequestModel.findOne().lean();

      await as(admin).post(`/api/admin/password-resets/${request._id}/dismiss`).expect(200);
      await login('arjun@example.com', 'Family2026').expect(200);
      expect(await AdminAuditLogModel.countDocuments({ action: 'password_reset.dismissed' })).toBe(1);
      const dismissed = await as(admin).get('/api/admin/password-resets?status=dismissed').expect(200);
      expect(dismissed.body.data).toHaveLength(1);
      expect(dismissed.body.data[0].handledBy).toMatchObject({ email: admin.email });
      await as(admin).post(`/api/admin/password-resets/${request._id}/dismiss`).expect(409);

      // They can ask again later
      await askForHelp('arjun@example.com');
      expect(await PasswordResetRequestModel.countDocuments({ status: 'pending' })).toBe(1);
    });

    it('a person blocked after asking cannot get a temporary password; the request closes', async () => {
      const admin = await createAdmin(app);
      const userId = await createEmailUser('arjun@example.com');
      await askForHelp('arjun@example.com');
      await UserModel.updateOne({ _id: userId }, { $set: { status: 'blocked' } });
      const request = await PasswordResetRequestModel.findOne().lean();

      await as(admin).post(`/api/admin/password-resets/${request._id}/temp-password`).expect(409);
      expect(await PasswordResetRequestModel.findById(request._id).lean()).toMatchObject({ status: 'dismissed' });
    });

    it('unknown and badly formed ids', async () => {
      const admin = await createAdmin(app);
      await as(admin).post('/api/admin/password-resets/not-an-id/dismiss').expect(400);
      await as(admin).post('/api/admin/password-resets/64b000000000000000000000/temp-password').expect(404);
    });

    it('support admins can see the queue but not act on it; family accounts get nothing', async () => {
      const support = await createAdmin(app, ADMIN_ROLE.SUPPORT);
      const familyId = await createEmailUser('arjun@example.com', 'Family2026');
      await askForHelp('arjun@example.com');
      const request = await PasswordResetRequestModel.findOne().lean();

      await as(support).get('/api/admin/password-resets').expect(200);
      await as(support).post(`/api/admin/password-resets/${request._id}/temp-password`).expect(403);
      await as(support).post(`/api/admin/password-resets/${request._id}/dismiss`).expect(403);
      expect(await PasswordResetRequestModel.findById(request._id).lean()).toMatchObject({ status: 'pending' });

      const family = await login('arjun@example.com', 'Family2026').expect(200);
      await api(app).get('/api/admin/password-resets').set('Authorization', family.body.data.token).expect(403);
      await api(app).get('/api/admin/password-resets').expect(401);
      expect(familyId).toBeTruthy();
    });
  });
});
