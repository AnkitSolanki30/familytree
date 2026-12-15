import { INestApplication } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import seedSuperAdmin from '../src/boot/03_seedSuperAdmin';
import config from '../src/config/config';
import AdminAuditLogModel from '../src/modules/admin/model/adminAuditLog.model';
import AccessRequestModel from '../src/modules/auth/model/accessRequest.model';
import UserModel, { ADMIN_ROLE } from '../src/modules/user/model/user.model';
import { api, createAdmin, createEmailUser, requestAccess, signUp, TestAdmin } from './helpers';
import { clearDatabase, startTestApp, stopTestApp } from './testApp';

// docs/features/24-admin-panel.md and 01-authentication.md (request login)
describe('Admin console (API)', () => {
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

  const asAdmin = (admin: TestAdmin) => ({
    get: (url: string) => api(app).get(url).set('Authorization', admin.token),
    post: (url: string) => api(app).post(url).set('Authorization', admin.token),
  });

  describe('first super admin from settings', () => {
    const original = { ...config.superAdmin };
    afterEach(() => {
      config.superAdmin = { ...original };
    });

    it('creates the account once, with that password, as a super admin', async () => {
      config.superAdmin = { email: 'owner@example.com', password: 'Owner2026', name: 'Ankit' };
      await seedSuperAdmin();
      await seedSuperAdmin();
      const users: any[] = await UserModel.find({ email: 'owner@example.com' }).select('+passwordHash').lean();
      expect(users).toHaveLength(1);
      expect(users[0]).toMatchObject({ name: 'Ankit', userType: 'ADMIN', adminRole: 'super_admin', emailVerified: true });
      expect(await bcrypt.compare('Owner2026', users[0].passwordHash)).toBe(true);
      await api(app).post('/api/admin/auth/login').send({ email: 'owner@example.com', password: 'Owner2026' }).expect(200);
    });

    it('promotes an existing account and keeps its password', async () => {
      const id = await createEmailUser('owner@example.com', 'Mine2026');
      config.superAdmin = { email: 'owner@example.com', password: 'Other2026', name: 'Ankit' };
      await seedSuperAdmin();
      const user: any = await UserModel.findById(id).select('+passwordHash').lean();
      expect(user).toMatchObject({ userType: 'ADMIN', adminRole: 'super_admin' });
      expect(await bcrypt.compare('Mine2026', user.passwordHash)).toBe(true);
    });

    it('refuses a weak password and does nothing without an email', async () => {
      config.superAdmin = { email: 'owner@example.com', password: 'password', name: 'Ankit' };
      await expect(seedSuperAdmin()).rejects.toThrow(/SUPER_ADMIN_PASSWORD/);
      config.superAdmin = { email: '', password: '', name: 'x' };
      await seedSuperAdmin();
      expect(await UserModel.countDocuments({})).toBe(0);
    });
  });

  describe('admin sign-in', () => {
    it('admins sign in and get their role; the sign-in is audited', async () => {
      const admin = await createAdmin(app);
      const me = await asAdmin(admin).get('/api/admin/auth/me').expect(200);
      expect(me.body.data).toMatchObject({ email: admin.email, userType: 'ADMIN', adminRole: 'super_admin' });
      expect(me.body.data.passwordHash).toBeUndefined();
      expect(await AdminAuditLogModel.countDocuments({ action: 'admin.signed_in', actor: admin.userId })).toBe(1);
    });

    it('a normal account gets the same answer as a wrong password', async () => {
      await createEmailUser('family@example.com');
      const notAdmin = await api(app).post('/api/admin/auth/login').send({ email: 'family@example.com', password: 'Family2026' }).expect(401);
      const wrong = await api(app).post('/api/admin/auth/login').send({ email: 'family@example.com', password: 'Wrong2026' }).expect(401);
      expect(notAdmin.body.message).toBe(wrong.body.message);
    });

    it('a blocked admin cannot sign in', async () => {
      const id = await createEmailUser('blocked@example.com', 'Admin2026', { userType: 'ADMIN', adminRole: 'super_admin', status: 'blocked' });
      expect(id).toBeTruthy();
      await api(app).post('/api/admin/auth/login').send({ email: 'blocked@example.com', password: 'Admin2026' }).expect(403);
    });
  });

  describe('every admin route refuses non-admins', () => {
    it('401 without a token, 403 for a family member', async () => {
      const user = await signUp(app);
      const req = await requestAccess(app);
      const routes: Array<[string, string]> = [
        ['get', '/api/admin/auth/me'],
        ['get', '/api/admin/access-requests'],
        ['post', `/api/admin/access-requests/${req.id}/approve`],
        ['post', `/api/admin/access-requests/${req.id}/reject`],
      ];
      for (const [method, url] of routes) {
        await api(app)[method](url).expect(401);
        await api(app)[method](url).set('Authorization', user.token).expect(403);
      }
      expect((await AccessRequestModel.findById(req.id).lean()).status).toBe('pending');
    });

    it('support admins can see requests but not approve or reject them', async () => {
      const support = await createAdmin(app, ADMIN_ROLE.SUPPORT);
      const req = await requestAccess(app);
      await asAdmin(support).get('/api/admin/access-requests').expect(200);
      await asAdmin(support).post(`/api/admin/access-requests/${req.id}/approve`).expect(403);
      await asAdmin(support).post(`/api/admin/access-requests/${req.id}/reject`).expect(403);
    });
  });

  describe('access requests', () => {
    it('lists pending requests newest first, with search and a count per status', async () => {
      const admin = await createAdmin(app);
      const a = await requestAccess(app, { name: 'Arjun Sharma', email: 'arjun@example.com' });
      await new Promise((r) => setTimeout(r, 5));
      const b = await requestAccess(app, { name: 'Priya Patel', email: 'priya@example.com' });
      await asAdmin(admin).post(`/api/admin/access-requests/${a.id}/reject`).send({}).expect(200);

      const pending = await asAdmin(admin).get('/api/admin/access-requests').expect(200);
      expect(pending.body.data.map((r) => r.email)).toEqual(['priya@example.com']);
      expect(pending.body.meta.summary).toEqual({ pending: 1, approved: 0, rejected: 1 });
      expect(pending.body.meta.totalRecords).toBe(1);

      const rejected = await asAdmin(admin).get('/api/admin/access-requests?status=rejected').expect(200);
      expect(rejected.body.data[0]).toMatchObject({ email: 'arjun@example.com', reviewedBy: { email: admin.email } });

      const found = await asAdmin(admin).get('/api/admin/access-requests?search=patel').expect(200);
      expect(found.body.data.map((r) => r._id)).toEqual([b.id]);
      const none = await asAdmin(admin).get(`/api/admin/access-requests?search=${encodeURIComponent('.*')}`).expect(200);
      expect(none.body.data).toHaveLength(0);
      await asAdmin(admin).get('/api/admin/access-requests?status=everything').expect(400);
    });

    it('approve creates the account with a one-time temporary password', async () => {
      const admin = await createAdmin(app);
      const req = await requestAccess(app, { name: 'Priya Patel', email: 'priya@example.com' });
      const res = await asAdmin(admin).post(`/api/admin/access-requests/${req.id}/approve`).expect(200);
      expect(res.body.msg).toMatch(/Priya Patel is approved/);
      const { tempPassword, tempPasswordExpiresAt, user } = res.body.data;
      expect(tempPassword).toMatch(/^[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}$/);
      const days = (new Date(tempPasswordExpiresAt).getTime() - Date.now()) / 86_400_000;
      expect(days).toBeGreaterThan(6.9);
      expect(days).toBeLessThanOrEqual(7);

      const stored: any = await UserModel.findById(user._id).select('+passwordHash').lean();
      expect(stored).toMatchObject({ email: 'priya@example.com', phone: req.phone && `+91${req.phone}`, emailVerified: true, mustChangePassword: true, userType: 'USER' });
      expect(stored.passwordHash).not.toContain(tempPassword);
      expect(await bcrypt.compare(tempPassword, stored.passwordHash)).toBe(true);

      const saved: any = await AccessRequestModel.findById(req.id).lean();
      expect(saved).toMatchObject({ status: 'approved' });
      expect(String(saved.user)).toBe(String(user._id));
      expect(String(saved.reviewedBy)).toBe(admin.userId);

      const audit: any = await AdminAuditLogModel.findOne({ action: 'access_request.approved' }).lean();
      expect(audit).toMatchObject({ actorEmail: admin.email, targetType: 'accessRequest' });
      expect(String(audit.targetId)).toBe(req.id);
      expect(JSON.stringify(audit)).not.toContain(tempPassword);

      // The password is never shown again
      const list = await asAdmin(admin).get('/api/admin/access-requests?status=approved').expect(200);
      expect(JSON.stringify(list.body)).not.toContain(tempPassword);
    });

    it('a request is handled only once', async () => {
      const admin = await createAdmin(app);
      const req = await requestAccess(app);
      await asAdmin(admin).post(`/api/admin/access-requests/${req.id}/approve`).expect(200);
      expect((await asAdmin(admin).post(`/api/admin/access-requests/${req.id}/approve`).expect(409)).body.message).toMatch(/already been handled/);
      await asAdmin(admin).post(`/api/admin/access-requests/${req.id}/reject`).send({}).expect(409);
      expect(await UserModel.countDocuments({ email: req.email })).toBe(1);
      expect(await AdminAuditLogModel.countDocuments({ action: 'access_request.approved' })).toBe(1);
    });

    it('two approvals at the same moment create one account', async () => {
      const admin = await createAdmin(app);
      const req = await requestAccess(app);
      const results = await Promise.all([
        asAdmin(admin).post(`/api/admin/access-requests/${req.id}/approve`),
        asAdmin(admin).post(`/api/admin/access-requests/${req.id}/approve`),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(await UserModel.countDocuments({ email: req.email })).toBe(1);
    });

    it('if the email was taken meanwhile, approval fails and the request is closed', async () => {
      const admin = await createAdmin(app);
      const req = await requestAccess(app, { email: 'race@example.com' });
      await createEmailUser('race@example.com');
      expect((await asAdmin(admin).post(`/api/admin/access-requests/${req.id}/approve`).expect(409)).body.message).toMatch(/already exists/);
      expect((await AccessRequestModel.findById(req.id).lean()).status).toBe('rejected');
      expect(await UserModel.countDocuments({ email: 'race@example.com' })).toBe(1);
    });

    it('reject keeps an optional reason and is audited', async () => {
      const admin = await createAdmin(app);
      const req = await requestAccess(app);
      await asAdmin(admin).post(`/api/admin/access-requests/${req.id}/reject`).send({ reason: 'x'.repeat(301) }).expect(400);
      await asAdmin(admin).post(`/api/admin/access-requests/${req.id}/reject`).send({ reason: ' Not family ' }).expect(200);
      const saved: any = await AccessRequestModel.findById(req.id).lean();
      expect(saved).toMatchObject({ status: 'rejected', rejectReason: 'Not family' });
      expect(await AdminAuditLogModel.countDocuments({ action: 'access_request.rejected' })).toBe(1);
      expect(await UserModel.countDocuments({ email: req.email })).toBe(0);
    });

    it('bad or unknown ids', async () => {
      const admin = await createAdmin(app);
      await asAdmin(admin).post('/api/admin/access-requests/not-an-id/approve').expect(400);
      await asAdmin(admin).post('/api/admin/access-requests/507f1f77bcf86cd799439011/approve').expect(404);
    });
  });
});
