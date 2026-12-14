import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { TREE_ROLES } from '../src/fixtures/permissions';
import MembershipModel from '../src/modules/trees/model/membership.model';
import OtpModel from '../src/modules/user/model/otp.model';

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

/** Signs up a new user by mobile OTP and returns their token. */
export async function signUp(app: INestApplication, name = 'Test User'): Promise<TestUser> {
  const phone = nextPhone();
  const sent = await api(app).post('/api/auth/otp/request').send({ phone }).expect(200);
  const res = await api(app)
    .post('/api/auth/otp/verify')
    .send({ phone, otp: sent.body.data.devCode, name })
    .expect(200);
  return { token: res.body.data.token, userId: String(res.body.data.user._id), phone, name };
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
