import { INestApplication } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import AdminAuditLogModel from '../src/modules/admin/model/adminAuditLog.model';
import TreeModel from '../src/modules/trees/model/tree.model';
import UserModel, { ADMIN_ROLE } from '../src/modules/user/model/user.model';
import { addMember, api, approvedUser, createAdmin, createEmailUser, createTree, requestAccess, signUp, TestAdmin } from './helpers';
import { clearDatabase, startTestApp, stopTestApp } from './testApp';

// docs/features/24-admin-panel.md — Part B: dashboard, users, trees, admins, audit log
describe('Admin console Part B (API)', () => {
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
    put: (url: string) => api(app).put(url).set('Authorization', admin.token),
    delete: (url: string) => api(app).delete(url).set('Authorization', admin.token),
  });
  const login = (email: string, password: string) => api(app).post('/api/auth/login').send({ email, password });
  const auditCount = (action: string) => AdminAuditLogModel.countDocuments({ action });

  describe('access rules', () => {
    it('every new route needs an admin; Admins page and block/unblock need a super admin', async () => {
      const family = await signUp(app);
      const support = await createAdmin(app, ADMIN_ROLE.SUPPORT);
      const target = await signUp(app, 'Target');
      const open = [
        ['get', '/api/admin/dashboard'],
        ['get', '/api/admin/users'],
        ['get', `/api/admin/users/${target.userId}`],
        ['get', '/api/admin/trees'],
        ['get', '/api/admin/audit'],
        ['get', '/api/admin/password-resets'],
      ];
      for (const [method, url] of open) {
        await api(app)[method](url).expect(401);
        await api(app)[method](url).set('Authorization', family.token).expect(403);
        await as(support)[method](url).expect(200);
      }
      for (const [method, url] of [
        ['get', '/api/admin/admins'],
        ['post', '/api/admin/admins'],
        ['post', `/api/admin/users/${target.userId}/block`],
        ['post', `/api/admin/users/${target.userId}/unblock`],
        ['post', `/api/admin/users/${target.userId}/temp-password`],
      ]) {
        await as(support)[method](url).expect(403);
      }
      // Support may sign people out, but only super admins set temporary passwords
      await as(support).post(`/api/admin/users/${target.userId}/sign-out`).expect(200);
    });
  });

  describe('dashboard', () => {
    it('counts users, active users, trees, people, sign-ups per day and things needing attention', async () => {
      const admin = await createAdmin(app);
      const a = await signUp(app, 'Arjun');
      const b = await signUp(app, 'Priya');
      await createTree(app, a);
      const deleted = await createTree(app, b, 'Old Tree');
      await TreeModel.updateOne({ _id: deleted }, { $set: { isDeleted: true, deletedAt: new Date() } });
      await TreeModel.updateMany({ isDeleted: false }, { $set: { peopleCount: 7 } });
      await UserModel.updateOne({ _id: b.userId }, { $set: { status: 'blocked' } });
      // createdAt is immutable through Mongoose, so move it straight in the collection
      await UserModel.collection.updateOne({ _id: new Types.ObjectId(a.userId) }, { $set: { createdAt: new Date(Date.now() - 10 * 86_400_000) } });
      await requestAccess(app);
      const person = await approvedUser(app, admin);
      await UserModel.updateOne({ _id: person.userId }, { $set: { tempPasswordExpiresAt: new Date(Date.now() - 1000) } });

      const res = await as(admin).get('/api/admin/dashboard').expect(200);
      const d = res.body.data;
      // family accounts only (the admin is not counted): Arjun, Priya, the approved person
      expect(d.users).toBe(3);
      expect(d.newUsers).toBe(2);
      expect(d.activeUsers).toBe(2); // signed in through the mobile code
      expect(d.trees).toBe(1);
      expect(d.treesInBin).toBe(1);
      expect(d.people).toBe(7);
      expect(d.signupsPerDay).toHaveLength(14);
      expect(d.signupsPerDay.at(-1).count).toBe(2);
      expect(d.signupsPerDay.reduce((sum, x) => sum + x.count, 0)).toBe(3); // 10 days ago is inside 14 days
      expect(d.attention).toEqual({ pendingRequests: 1, pendingPasswordResets: 0, expiredTempPasswords: 1, blockedUsers: 1 });
    });
  });

  describe('users', () => {
    it('lists, searches and filters; shows tree counts and no secrets', async () => {
      const admin = await createAdmin(app);
      const a = await signUp(app, 'Arjun Sharma');
      await createTree(app, a);
      const person = await approvedUser(app, admin);
      const b = await signUp(app, 'Kavya Singh');
      await UserModel.updateOne({ _id: b.userId }, { $set: { status: 'blocked' } });

      const all = await as(admin).get('/api/admin/users').expect(200);
      expect(all.body.meta.totalRecords).toBe(4); // three family accounts + the admin
      expect(JSON.stringify(all.body)).not.toMatch(/passwordHash/);
      expect(all.body.data.find((u) => u.name === 'Arjun Sharma').treesCount).toBe(1);

      const must = await as(admin).get('/api/admin/users?filter=mustChangePassword').expect(200);
      expect(must.body.data.map((u) => u._id)).toEqual([person.userId]);
      const blocked = await as(admin).get('/api/admin/users?filter=blocked').expect(200);
      expect(blocked.body.data.map((u) => u.name)).toEqual(['Kavya Singh']);
      const found = await as(admin).get('/api/admin/users?search=sharma').expect(200);
      expect(found.body.data.map((u) => u.name)).toEqual(['Arjun Sharma']);
      await as(admin).get('/api/admin/users?filter=everyone').expect(400);
    });

    it('details show who approved the account and its trees with roles, never tree contents', async () => {
      const admin = await createAdmin(app);
      const person = await approvedUser(app, admin);
      const owner = await signUp(app, 'Owner');
      const treeId = await createTree(app, owner, 'Patel Kutumb');
      await addMember(treeId, { userId: person.userId } as any, 'EDITOR');
      const res = await as(admin).get(`/api/admin/users/${person.userId}`).expect(200);
      expect(res.body.data).toMatchObject({ mustChangePassword: true, approvedBy: { email: admin.email } });
      expect(res.body.data.trees).toEqual([{ _id: treeId, name: 'Patel Kutumb', role: 'EDITOR' }]);
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|firstName|birth/);
      await as(admin).get('/api/admin/users/507f1f77bcf86cd799439011').expect(404);
      await as(admin).get('/api/admin/users/nope').expect(400);
    });

    it('sign out everywhere ends existing sessions; signing in again works', async () => {
      const admin = await createAdmin(app);
      await createEmailUser('arjun@example.com');
      const old = (await login('arjun@example.com', 'Family2026').expect(200)).body.data;
      await new Promise((r) => setTimeout(r, 1100));
      await as(admin).post(`/api/admin/users/${old.user._id}/sign-out`).expect(200);
      await api(app).get('/api/users/me').set('Authorization', old.token).expect(401);
      const again = (await login('arjun@example.com', 'Family2026').expect(200)).body.data;
      await api(app).get('/api/users/me').set('Authorization', again.token).expect(200);
      expect(await auditCount('user.signed_out_everywhere')).toBe(1);
    });

    it('a new temporary password ends sessions and must be changed; shown once, never stored in the audit', async () => {
      const admin = await createAdmin(app);
      const id = await createEmailUser('arjun@example.com');
      const old = (await login('arjun@example.com', 'Family2026').expect(200)).body.data.token;
      await new Promise((r) => setTimeout(r, 1100));
      const res = await as(admin).post(`/api/admin/users/${id}/temp-password`).expect(200);
      const temp = res.body.data.tempPassword;
      expect(temp).toMatch(/^\w{4}-\w{4}-\w{4}$/);
      await api(app).get('/api/users/me').set('Authorization', old).expect(401);
      await login('arjun@example.com', 'Family2026').expect(401);
      const signedIn = await login('arjun@example.com', temp).expect(200);
      expect(signedIn.body.data.user.mustChangePassword).toBe(true);
      const audit = await AdminAuditLogModel.findOne({ action: 'user.temp_password_issued' }).lean();
      expect(JSON.stringify(audit)).not.toContain(temp);
      const stored: any = await UserModel.findById(id).select('+passwordHash').lean();
      expect(await bcrypt.compare(temp, stored.passwordHash)).toBe(true);
    });

    it('accounts without an email cannot get a temporary password', async () => {
      const admin = await createAdmin(app);
      const phoneOnly = await signUp(app);
      expect((await as(admin).post(`/api/admin/users/${phoneOnly.userId}/temp-password`).expect(400)).body.message).toMatch(/no email/);
    });

    it('block signs out and refuses sign-in at once; unblock lets them back; both audited', async () => {
      const admin = await createAdmin(app);
      const id = await createEmailUser('arjun@example.com');
      const token = (await login('arjun@example.com', 'Family2026').expect(200)).body.data.token;
      await as(admin).post(`/api/admin/users/${id}/block`).expect(200);
      const refused = await api(app).get('/api/users/me').set('Authorization', token).expect(403);
      expect(refused.body.error).toBe('Account Blocked');
      expect((await login('arjun@example.com', 'Family2026').expect(403)).body.error).toBe('Account Blocked');
      await as(admin).post(`/api/admin/users/${id}/block`).expect(409);

      await as(admin).post(`/api/admin/users/${id}/unblock`).expect(200);
      await login('arjun@example.com', 'Family2026').expect(200);
      await as(admin).post(`/api/admin/users/${id}/unblock`).expect(409);
      expect(await auditCount('user.blocked')).toBe(1);
      expect(await auditCount('user.unblocked')).toBe(1);
    });

    it('never on yourself, and admin accounts are managed on the Admins page', async () => {
      const admin = await createAdmin(app);
      const other = await createAdmin(app, ADMIN_ROLE.SUPPORT);
      for (const action of ['sign-out', 'temp-password', 'block']) {
        expect((await as(admin).post(`/api/admin/users/${admin.userId}/${action}`).expect(403)).body.message).toMatch(/your own account/);
        expect((await as(admin).post(`/api/admin/users/${other.userId}/${action}`).expect(403)).body.message).toMatch(/Admins page/);
      }
    });
  });

  describe('trees', () => {
    it('lists trees with owner, people and member counts; searches by tree or owner; members without people', async () => {
      const admin = await createAdmin(app);
      const owner = await signUp(app, 'Arjun Sharma');
      const editor = await signUp(app, 'Priya Patel');
      const treeId = await createTree(app, owner, 'Sharma Parivar');
      await addMember(treeId, editor, 'EDITOR');
      const binned = await createTree(app, editor, 'Old Tree');
      await TreeModel.updateOne({ _id: binned }, { $set: { isDeleted: true, deletedAt: new Date(Date.now() - 5 * 86_400_000) } });

      const res = await as(admin).get('/api/admin/trees').expect(200);
      const sharma = res.body.data.find((t) => t.name === 'Sharma Parivar');
      expect(sharma).toMatchObject({ membersCount: 2, isDeleted: false, owner: { name: 'Arjun Sharma' } });
      expect(res.body.data.find((t) => t.name === 'Old Tree')).toMatchObject({ isDeleted: true, restorableDaysLeft: 25 });

      expect((await as(admin).get('/api/admin/trees?search=parivar').expect(200)).body.data.map((t) => t.name)).toEqual(['Sharma Parivar']);
      expect((await as(admin).get('/api/admin/trees?search=priya').expect(200)).body.data.map((t) => t.name)).toEqual(['Old Tree']);

      const members = await as(admin).get(`/api/admin/trees/${treeId}/members`).expect(200);
      expect(members.body.data.tree.name).toBe('Sharma Parivar');
      expect(members.body.data.members.map((m) => [m.user.name, m.role])).toEqual([
        ['Arjun Sharma', 'OWNER'],
        ['Priya Patel', 'EDITOR'],
      ]);
      expect(JSON.stringify(members.body)).not.toMatch(/firstName|person/);
      await as(admin).get('/api/admin/trees/507f1f77bcf86cd799439011/members').expect(404);
    });
  });

  describe('admins', () => {
    it('adds an existing account (keeps its password) or a new one (temporary password, must change)', async () => {
      const admin = await createAdmin(app);
      await createEmailUser('neha@example.com', 'Neha2026');
      const promoted = await as(admin).post('/api/admin/admins').send({ email: 'Neha@example.com', role: 'support' }).expect(201);
      expect(promoted.body.data.tempPassword).toBeUndefined();
      await api(app).post('/api/admin/auth/login').send({ email: 'neha@example.com', password: 'Neha2026' }).expect(200);
      await as(admin).post('/api/admin/admins').send({ email: 'neha@example.com', role: 'support' }).expect(409);

      await as(admin).post('/api/admin/admins').send({ email: 'new@example.com', role: 'support' }).expect(400);
      const created = await as(admin).post('/api/admin/admins').send({ email: 'new@example.com', name: 'New Admin', role: 'super_admin' }).expect(201);
      const temp = created.body.data.tempPassword;
      const signIn = await api(app).post('/api/admin/auth/login').send({ email: 'new@example.com', password: temp }).expect(200);
      expect(signIn.body.data.user).toMatchObject({ adminRole: 'super_admin', mustChangePassword: true });
      // Must change the password before using the console
      await api(app).get('/api/admin/users').set('Authorization', signIn.body.data.token).expect(403);
      await api(app)
        .post('/api/auth/change-password')
        .set('Authorization', signIn.body.data.token)
        .send({ currentPassword: temp, newPassword: 'Admin2027', confirmPassword: 'Admin2027' })
        .expect(200);

      await as(admin).post('/api/admin/admins').send({ email: 'x@example.com', name: 'X Y', role: 'finance' }).expect(400);
      const list = await as(admin).get('/api/admin/admins').expect(200);
      expect(list.body.data.map((a) => a.email).sort()).toEqual([admin.email, 'neha@example.com', 'new@example.com'].sort());
      expect(await auditCount('admin.added')).toBe(2);
    });

    it('changes roles and removes admins, but never your own', async () => {
      const admin = await createAdmin(app);
      const other = await createAdmin(app, ADMIN_ROLE.SUPPORT);
      await as(admin).put(`/api/admin/admins/${admin.userId}/role`).send({ role: 'support' }).expect(403);
      await as(admin).delete(`/api/admin/admins/${admin.userId}`).expect(403);
      await as(admin).put(`/api/admin/admins/${other.userId}/role`).send({ role: 'owner' }).expect(400);

      await as(admin).put(`/api/admin/admins/${other.userId}/role`).send({ role: 'super_admin' }).expect(200);
      await as(other).get('/api/admin/admins').expect(200);
      await as(admin).put(`/api/admin/admins/${other.userId}/role`).send({ role: 'support' }).expect(200);
      await as(other).get('/api/admin/admins').expect(403);

      expect((await as(admin).delete(`/api/admin/admins/${other.userId}`).expect(200)).body.msg).toMatch(/no longer an admin/);
      expect(await UserModel.findById(other.userId).lean()).toMatchObject({ userType: 'USER', adminRole: null });
      await as(other).get('/api/admin/users').expect(403);
      await as(admin).delete(`/api/admin/admins/${other.userId}`).expect(404);
      expect(await auditCount('admin.role_changed')).toBe(2);
      expect(await auditCount('admin.removed')).toBe(1);
    });

    it('never leaves no active super admin', async () => {
      const leaving = await createAdmin(app);
      const only = await createAdmin(app);
      // "leaving" has asked for account deletion, so it no longer counts as an active super admin
      await UserModel.updateOne({ _id: leaving.userId }, { $set: { status: 'pendingDeletion' } });
      const res = await as(leaving).put(`/api/admin/admins/${only.userId}/role`).send({ role: 'support' }).expect(400);
      expect(res.body.message).toMatch(/at least one super admin/);
      await as(leaving).delete(`/api/admin/admins/${only.userId}`).expect(400);
      // With "only" acting, removing "leaving" is fine: "only" remains
      await as(only).delete(`/api/admin/admins/${leaving.userId}`).expect(200);
    });
  });

  describe('audit log', () => {
    it('newest first, filtered by action, admin and day; lists the admins who acted', async () => {
      const a = await createAdmin(app);
      const b = await createAdmin(app);
      const req = await requestAccess(app);
      await as(a).post(`/api/admin/access-requests/${req.id}/reject`).send({}).expect(200);
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

      const all = await as(a).get('/api/admin/audit').expect(200);
      expect(all.body.data[0].action).toBe('access_request.rejected');
      expect(all.body.meta.totalRecords).toBe(3); // two sign-ins + the rejection
      expect(all.body.meta.actors.map((x) => x.email).sort()).toEqual([a.email, b.email].sort());

      expect((await as(a).get('/api/admin/audit?action=admin.signed_in').expect(200)).body.data).toHaveLength(2);
      expect((await as(a).get(`/api/admin/audit?actor=${b.userId}`).expect(200)).body.data.map((x) => x.action)).toEqual(['admin.signed_in']);
      expect((await as(a).get(`/api/admin/audit?from=${today}&to=${today}`).expect(200)).body.meta.totalRecords).toBe(3);
      expect((await as(a).get('/api/admin/audit?to=2020-01-01').expect(200)).body.meta.totalRecords).toBe(0);
      await as(a).get('/api/admin/audit?action=delete_everything').expect(400);
      await as(a).get('/api/admin/audit?from=2026-02-30').expect(400);
    });
  });
});
