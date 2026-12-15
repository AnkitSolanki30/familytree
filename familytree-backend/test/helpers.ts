import { INestApplication } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { TREE_ROLES } from '../src/fixtures/permissions';
import MembershipModel from '../src/modules/trees/model/membership.model';
import OtpModel from '../src/modules/auth/model/otp.model';
import UserModel, { ADMIN_ROLE, USER_TYPE } from '../src/modules/user/model/user.model';

let phoneCounter = 0;

/** A fresh valid Indian mobile number for each call. */
export function nextPhone(): string {
  phoneCounter += 1;
  return `98${String(Date.now() % 1e4).padStart(4, '0')}${String(phoneCounter).padStart(4, '0')}`;
}

export const api = (app: INestApplication) => request(app.getHttpServer());

/** Lets a test ask for another OTP straight away (skips the 30-second wait). */
export async function allowOtpResend(phone: string) {
  await OtpModel.updateOne({ phone: `+91${phone}` }, { $set: { sentAt: [] } });
}

export interface TestUser {
  token: string;
  userId: string;
  phone: string;
  name: string;
}

/**
 * A ready-to-use user: created straight in the database (as an approved account would be),
 * then signed in with a mobile code. New accounts can no longer be made through the code itself.
 */
export async function signUp(app: INestApplication, name = 'Test User'): Promise<TestUser> {
  const phone = nextPhone();
  await UserModel.create({ name, phone: `+91${phone}`, authProviders: ['phone'] });
  const sent = await api(app).post('/api/auth/otp/request').send({ phone }).expect(200);
  const res = await api(app).post('/api/auth/otp/verify').send({ phone, otp: sent.body.data.devCode }).expect(200);
  return { token: res.body.data.token, userId: String(res.body.data.user._id), phone, name };
}

/** An email + password account written straight to the database. */
export async function createEmailUser(
  email: string,
  password = 'Family2026',
  extra: Record<string, any> = {},
): Promise<string> {
  const user = await UserModel.create({
    name: 'Arjun',
    email,
    emailVerified: true,
    passwordHash: await bcrypt.hash(password, 4),
    authProviders: ['email'],
    ...extra,
  });
  return String(user._id);
}

export interface TestAdmin {
  token: string;
  userId: string;
  email: string;
}

let adminCounter = 0;

/** An admin of the given role, signed in through the admin login. */
export async function createAdmin(
  app: INestApplication,
  role: string = ADMIN_ROLE.SUPER_ADMIN,
): Promise<TestAdmin> {
  adminCounter += 1;
  const email = `admin${adminCounter}.${Date.now()}@example.com`;
  const userId = await createEmailUser(email, 'Admin2026', { userType: USER_TYPE.ADMIN, adminRole: role });
  const res = await api(app).post('/api/admin/auth/login').send({ email, password: 'Admin2026' }).expect(200);
  return { token: res.body.data.token, userId, email };
}

/** A sign-up request through the public endpoint; returns its id. */
export async function requestAccess(
  app: INestApplication,
  overrides: Record<string, any> = {},
): Promise<{ id: string; email: string; phone: string }> {
  const email = overrides.email ?? `req.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.com`;
  const phone = overrides.phone ?? nextPhone();
  const res = await api(app)
    .post('/api/auth/access-request')
    .send({ name: 'Priya Patel', email, phone, ...overrides });
  if (res.status !== 201) throw new Error(`requestAccess: ${res.status} ${JSON.stringify(res.body)}`);
  return { id: String(res.body.data._id), email, phone };
}

/** Request login → approve → returns the temporary password and the new account's email. */
export async function approvedUser(app: INestApplication, admin: TestAdmin) {
  const req = await requestAccess(app);
  const res = await api(app)
    .post(`/api/admin/access-requests/${req.id}/approve`)
    .set('Authorization', admin.token)
    .expect(200);
  return { ...req, tempPassword: res.body.data.tempPassword as string, userId: String(res.body.data.user._id) };
}

export async function createTree(app: INestApplication, user: TestUser, name = 'Sharma Parivar'): Promise<string> {
  const res = await api(app).post('/api/trees').set('Authorization', user.token).send({ name }).expect(201);
  return String(res.body.data._id);
}

/** Adds an existing user to a tree with a role (invites arrive in Phase 2). */
export async function addMember(treeId: string, user: TestUser, role: keyof typeof TREE_ROLES) {
  const m = await MembershipModel.create({ tree: treeId, user: user.userId, role });
  return String(m._id);
}

/** Request helper with auth + tree headers. */
export function asUser(app: INestApplication, user: TestUser, treeId?: string) {
  const withHeaders = (r: request.Test) => {
    r.set('Authorization', user.token);
    if (treeId) r.set('X-Tree-Id', treeId);
    return r;
  };
  return {
    get: (url: string) => withHeaders(api(app).get(url)),
    post: (url: string) => withHeaders(api(app).post(url)),
    put: (url: string) => withHeaders(api(app).put(url)),
    delete: (url: string) => withHeaders(api(app).delete(url)),
  };
}

/** Adds a person through the API and returns its id. `extra` is merged into the body. */
export async function addPerson(
  app: INestApplication,
  user: TestUser,
  treeId: string,
  firstName: string,
  gender: 'male' | 'female' | 'other' | 'unknown',
  extra: Record<string, any> = {},
): Promise<string> {
  const res = await asUser(app, user, treeId).post('/api/people').send({ firstName, gender, ...extra });
  if (res.status !== 201) throw new Error(`addPerson ${firstName}: ${res.status} ${JSON.stringify(res.body)}`);
  return String(res.body.data._id);
}

/** Shortcut for relativeOf. */
export const rel = (personId: string, relation: string, more: Record<string, any> = {}) => ({
  relativeOf: { personId, relation, ...more },
});
