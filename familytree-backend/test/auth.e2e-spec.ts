import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { GoogleVerifier } from '../src/modules/auth/google.verifier';
import AuthTokenModel from '../src/modules/auth/model/authToken.model';
import OtpModel from '../src/modules/auth/model/otp.model';
import AccessRequestModel from '../src/modules/auth/model/accessRequest.model';
import UserModel from '../src/modules/user/model/user.model';
import config from '../src/config/config';
import { allowOtpResend, api, approvedUser, createAdmin, createEmailUser, nextPhone, requestAccess, signUp } from './helpers';
import { clearDatabase, startTestApp, stopTestApp } from './testApp';

describe('Authentication (API)', () => {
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

  describe('mobile OTP', () => {
    it('sends a code, but an unknown number cannot create an account', async () => {
      const phone = nextPhone();
      const sent = await api(app).post('/api/auth/otp/request').send({ phone }).expect(200);
      expect(sent.body.msg).toMatch(/6-digit code/);
      expect(sent.body.data).toMatchObject({ phone: `+91${phone}`, expiresIn: 300, resendIn: 30 });
      expect(sent.body.data.devCode).toMatch(/^\d{6}$/);

      const refused = await api(app)
        .post('/api/auth/otp/verify')
        .send({ phone, otp: sent.body.data.devCode, name: 'Arjun Sharma' })
        .expect(403);
      expect(refused.body.message).toMatch(/request login/);
      expect(await UserModel.countDocuments({ phone: `+91${phone}` })).toBe(0);
    });

    it('signs in an existing user and the code works only once', async () => {
      const user = await signUp(app, 'Kavya');
      await allowOtpResend(user.phone);
      const sent = await api(app).post('/api/auth/otp/request').send({ phone: user.phone }).expect(200);
      const res = await api(app)
        .post('/api/auth/otp/verify')
        .send({ phone: user.phone, otp: sent.body.data.devCode, keepSignedIn: true })
        .expect(200);
      expect(res.body.data.isNewUser).toBe(false);
      const decoded: any = new JwtService().decode(res.body.data.token);
      expect(decoded.exp - decoded.iat).toBe(30 * 24 * 60 * 60);
      await api(app)
        .post('/api/auth/otp/verify')
        .send({ phone: user.phone, otp: sent.body.data.devCode })
        .expect(400);
    });

    it('short session (1 day) unless keep signed in', async () => {
      const user = await signUp(app);
      const decoded: any = new JwtService().decode(user.token);
      expect(decoded.exp - decoded.iat).toBe(24 * 60 * 60);
    });

    it('rejects invalid numbers', async () => {
      const res = await api(app).post('/api/auth/otp/request').send({ phone: '12345' }).expect(400);
      expect(res.body).toEqual({ error: 'Bad Request', message: 'Enter a valid mobile number.' });
      await api(app).post('/api/auth/otp/request').send({}).expect(400);
    });

    it('wrong code reduces tries, 5 wrong codes lock the number for 15 minutes', async () => {
      const phone = nextPhone();
      const sent = await api(app).post('/api/auth/otp/request').send({ phone }).expect(200);
      const wrong = sent.body.data.devCode === '000000' ? '111111' : '000000';
      for (let i = 1; i <= 4; i += 1) {
        const res = await api(app).post('/api/auth/otp/verify').send({ phone, otp: wrong }).expect(400);
        expect(res.body.message).toContain(`${5 - i} ${5 - i === 1 ? 'try' : 'tries'} left`);
      }
      const locked = await api(app).post('/api/auth/otp/verify').send({ phone, otp: wrong }).expect(429);
      expect(locked.body.message).toContain('15 minutes');
      // Even the right code is refused while locked, and so is a new code.
      await api(app).post('/api/auth/otp/verify').send({ phone, otp: sent.body.data.devCode }).expect(429);
      await api(app).post('/api/auth/otp/request').send({ phone }).expect(429);
    });

    it('expired code is refused', async () => {
      const phone = nextPhone();
      const sent = await api(app).post('/api/auth/otp/request').send({ phone }).expect(200);
      await OtpModel.updateOne({ phone: `+91${phone}` }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
      const res = await api(app)
        .post('/api/auth/otp/verify')
        .send({ phone, otp: sent.body.data.devCode, name: 'Late' })
        .expect(400);
      expect(res.body.message).toMatch(/expired/);
    });

    it('stores only a hash of the code', async () => {
      const phone = nextPhone();
      const sent = await api(app).post('/api/auth/otp/request').send({ phone }).expect(200);
      const record = await OtpModel.findOne({ phone: `+91${phone}` }).lean();
      expect(record.codeHash).toBeTruthy();
      expect(JSON.stringify(record)).not.toContain(sent.body.data.devCode);
    });

    it('resend waits 30 seconds and allows 5 codes per hour', async () => {
      const phone = nextPhone();
      await api(app).post('/api/auth/otp/request').send({ phone }).expect(200);
      const wait = await api(app).post('/api/auth/otp/request').send({ phone }).expect(429);
      expect(wait.body.message).toMatch(/wait \d+ seconds/);
      const old = (n: number) => new Date(Date.now() - n * 60 * 1000);
      await OtpModel.updateOne({ phone: `+91${phone}` }, { $set: { sentAt: [old(50), old(40), old(30), old(20), old(10)] } });
      const limit = await api(app).post('/api/auth/otp/request').send({ phone }).expect(429);
      expect(limit.body.message).toMatch(/an hour/);
      await OtpModel.updateOne({ phone: `+91${phone}` }, { $set: { sentAt: [old(70), old(40)] } });
      await api(app).post('/api/auth/otp/request').send({ phone }).expect(200);
    });

    it('blocked users cannot sign in', async () => {
      const user = await signUp(app);
      await UserModel.updateOne({ _id: user.userId }, { $set: { status: 'blocked' } });
      await allowOtpResend(user.phone);
      const sent = await api(app).post('/api/auth/otp/request').send({ phone: user.phone }).expect(200);
      await api(app).post('/api/auth/otp/verify').send({ phone: user.phone, otp: sent.body.data.devCode }).expect(403);
      await api(app).get('/api/users/me').set('Authorization', user.token).expect(403);
    });
  });

  describe('email + password', () => {
    const login = (email: string, password = 'Family2026') => api(app).post('/api/auth/login').send({ email, password });

    it('the old self sign-up route is gone', async () => {
      await api(app).post('/api/auth/register').send({ name: 'A', email: 'a@b.co', password: 'Family2026' }).expect(404);
    });

    it('an unverified account must verify first; the link signs in once; then login works', async () => {
      await createEmailUser('arjun@example.com', 'Family2026', { emailVerified: false });
      await login('arjun@example.com').expect(406);
      const resent = await api(app).post('/api/auth/resend-verification').send({ email: 'arjun@example.com' }).expect(200);
      const token = resent.body.data.devToken;
      expect(token).toMatch(/^[a-f0-9]{64}$/);

      const verified = await api(app).get(`/api/auth/verify-email?token=${token}`).expect(200);
      expect(verified.body.data.user.emailVerified).toBe(true);
      await api(app).get(`/api/auth/verify-email?token=${token}`).expect(400);

      const ok = await login('ARJUN@example.com').expect(200);
      expect(ok.body.data.user.email).toBe('arjun@example.com');
      expect(ok.body.data.user.mustChangePassword).toBe(false);
    });

    it('validates the login fields', async () => {
      expect((await login('not-an-email').expect(400)).body.message).toBe('Enter a valid email');
      await api(app).post('/api/auth/login').send({ email: 'a@b.co' }).expect(400);
      await api(app).post('/api/auth/login').send({ email: 'a@b.co', password: 'x', isAdmin: true }).expect(400);
    });

    it('wrong password gives one generic message; 10 failures lock sign-in', async () => {
      await createEmailUser('arjun@example.com');
      const wrong = await login('arjun@example.com', 'Wrong2026').expect(401);
      const unknown = await login('nobody@example.com', 'Wrong2026').expect(401);
      expect(wrong.body.message).toBe(unknown.body.message);
      for (let i = 0; i < 9; i += 1) await login('arjun@example.com', 'Wrong2026').expect(401);
      await login('arjun@example.com').expect(429);
    });

    it('resend verification and forgot password never reveal whether an account exists', async () => {
      const a = await api(app).post('/api/auth/resend-verification').send({ email: 'nobody@example.com' }).expect(200);
      const b = await api(app).post('/api/auth/forgot-password').send({ email: 'nobody@example.com' }).expect(200);
      expect(a.body.data).toEqual({});
      expect(b.body.data).toEqual({});
      await createEmailUser('arjun@example.com', 'Family2026', { emailVerified: false });
      const c = await api(app).post('/api/auth/resend-verification').send({ email: 'arjun@example.com' }).expect(200);
      expect(c.body.msg).toBe(a.body.msg);
    });

    it('reset password: link works once, old sessions end, new password works', async () => {
      await createEmailUser('arjun@example.com');
      const oldToken = (await login('arjun@example.com').expect(200)).body.data.token;
      await new Promise((r) => setTimeout(r, 1100));

      const forgot = await api(app).post('/api/auth/forgot-password').send({ email: 'arjun@example.com' }).expect(200);
      const token = forgot.body.data.devToken;
      expect((await api(app).post('/api/auth/reset-password').send({ token, password: 'weak' }).expect(400)).body.message).toMatch(
        /at least 8/,
      );
      await api(app).post('/api/auth/reset-password').send({ token, password: 'NewFamily2027' }).expect(200);
      await api(app).post('/api/auth/reset-password').send({ token, password: 'NewFamily2028' }).expect(400);

      await api(app).get('/api/users/me').set('Authorization', oldToken).expect(401);
      await login('arjun@example.com').expect(401);
      await login('arjun@example.com', 'NewFamily2027').expect(200);
    });

    it('expired reset link is refused', async () => {
      await createEmailUser('arjun@example.com');
      const forgot = await api(app).post('/api/auth/forgot-password').send({ email: 'arjun@example.com' }).expect(200);
      await AuthTokenModel.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
      await api(app).post('/api/auth/reset-password').send({ token: forgot.body.data.devToken, password: 'NewFamily2027' }).expect(400);
    });
  });

  describe('request login', () => {
    const send = (body: Record<string, any>) => api(app).post('/api/auth/access-request').send(body);
    const valid = () => ({ name: '  Priya   Patel ', email: 'Priya@Example.com', phone: nextPhone() });

    it('saves a pending request and creates no account', async () => {
      const body = valid();
      const res = await send(body).expect(201);
      expect(res.body.msg).toMatch(/request has been sent/);
      expect(res.body.data).toMatchObject({ name: 'Priya Patel', email: 'priya@example.com' });
      const saved: any = await AccessRequestModel.findById(res.body.data._id).lean();
      expect(saved).toMatchObject({ status: 'pending', phone: `+91${body.phone}`, email: 'priya@example.com' });
      expect(await UserModel.countDocuments({ email: 'priya@example.com' })).toBe(0);
    });

    it('validates name, email, mobile and refuses unknown fields', async () => {
      expect((await send({ ...valid(), name: 'P' }).expect(400)).body.message).toMatch(/2 to 80/);
      expect((await send({ ...valid(), email: 'nope' }).expect(400)).body.message).toBe('Enter a valid email');
      expect((await send({ ...valid(), phone: '12345' }).expect(400)).body.message).toBe('Enter a valid mobile number.');
      await send({ name: 'Priya', email: 'p@example.com' }).expect(400);
      await send({ ...valid(), userType: 'ADMIN' }).expect(400);
    });

    it('one open request per email or mobile; existing accounts are told to sign in', async () => {
      const first = valid();
      await send(first).expect(201);
      expect((await send({ ...valid(), email: first.email }).expect(409)).body.message).toMatch(/already waiting/);
      expect((await send({ ...valid(), phone: first.phone }).expect(409)).body.message).toMatch(/already waiting/);

      await createEmailUser('taken@example.com');
      expect((await send({ ...valid(), email: 'taken@example.com' }).expect(409)).body.message).toMatch(/already exists/);
      const phoneUser = await signUp(app);
      expect((await send({ ...valid(), phone: phoneUser.phone }).expect(409)).body.message).toMatch(/mobile number already exists/);
    });

    it('a rejected request can be sent again', async () => {
      const req = await requestAccess(app, { email: 'again@example.com' });
      await AccessRequestModel.updateOne({ _id: req.id }, { $set: { status: 'rejected' } });
      await requestAccess(app, { email: 'again@example.com' });
      expect(await AccessRequestModel.countDocuments({ email: 'again@example.com' })).toBe(2);
    });
  });

  describe('temporary password and first sign-in', () => {
    const login = (email: string, password: string) => api(app).post('/api/auth/login').send({ email, password });
    const change = (token: string, body: Record<string, any>) =>
      api(app).post('/api/auth/change-password').set('Authorization', token).send(body);

    it('must change the temporary password before using anything else', async () => {
      const admin = await createAdmin(app);
      const person = await approvedUser(app, admin);
      const signedIn = await login(person.email, person.tempPassword).expect(200);
      expect(signedIn.body.data.user.mustChangePassword).toBe(true);
      const temp = signedIn.body.data.token;

      expect((await api(app).get('/api/users/me').set('Authorization', temp).expect(200)).body.data.user.mustChangePassword).toBe(true);
      const blocked = await api(app).get('/api/trees').set('Authorization', temp).expect(403);
      expect(blocked.body).toMatchObject({ error: 'Password Change Required' });
      expect(blocked.body.message).toMatch(/choose a new password/);
      await api(app).put('/api/users/me').set('Authorization', temp).send({ name: 'X Y' }).expect(403);

      expect((await change(temp, { currentPassword: person.tempPassword, newPassword: 'Family2026', confirmPassword: 'Family2027' }).expect(400)).body.message).toMatch(/do not match/);
      expect((await change(temp, { currentPassword: 'Wrong2026', newPassword: 'Family2026', confirmPassword: 'Family2026' }).expect(400)).body.message).toMatch(/current password/);
      expect((await change(temp, { currentPassword: person.tempPassword, newPassword: 'short', confirmPassword: 'short' }).expect(400)).body.message).toMatch(/at least 8/);
      expect((await change(temp, { currentPassword: person.tempPassword, newPassword: person.tempPassword, confirmPassword: person.tempPassword }).expect(400)).body.message).toMatch(/different/);
      await change(temp, { currentPassword: person.tempPassword }).expect(400);

      await new Promise((r) => setTimeout(r, 1100));
      const done = await change(temp, { currentPassword: person.tempPassword, newPassword: 'Family2026', confirmPassword: 'Family2026' }).expect(200);
      expect(done.body.msg).toMatch(/password has been changed/);
      expect(done.body.data.user.mustChangePassword).toBe(false);
      const fresh = done.body.data.token;

      await api(app).get('/api/trees').set('Authorization', temp).expect(401);
      await api(app).get('/api/trees').set('Authorization', fresh).expect(200);
      await login(person.email, person.tempPassword).expect(401);
      await login(person.email, 'Family2026').expect(200);
      const stored: any = await UserModel.findById(person.userId).lean();
      expect(stored.tempPasswordExpiresAt).toBeUndefined();
    });

    it('an expired temporary password is refused with a clear message', async () => {
      const admin = await createAdmin(app);
      const person = await approvedUser(app, admin);
      await UserModel.updateOne({ _id: person.userId }, { $set: { tempPasswordExpiresAt: new Date(Date.now() - 1000) } });
      const res = await login(person.email, person.tempPassword).expect(403);
      expect(res.body.message).toMatch(/temporary password has expired/);
    });

    it('a reset link also replaces an (expired) temporary password', async () => {
      const admin = await createAdmin(app);
      const person = await approvedUser(app, admin);
      await UserModel.updateOne({ _id: person.userId }, { $set: { tempPasswordExpiresAt: new Date(Date.now() - 1000) } });
      const forgot = await api(app).post('/api/auth/forgot-password').send({ email: person.email }).expect(200);
      await api(app).post('/api/auth/reset-password').send({ token: forgot.body.data.devToken, password: 'Family2026' }).expect(200);
      const res = await login(person.email, 'Family2026').expect(200);
      expect(res.body.data.user.mustChangePassword).toBe(false);
      await api(app).get('/api/trees').set('Authorization', res.body.data.token).expect(200);
    });

    it('change password needs a signed-in user, and works for normal accounts too', async () => {
      await api(app).post('/api/auth/change-password').send({ currentPassword: 'a', newPassword: 'b', confirmPassword: 'b' }).expect(401);
      await createEmailUser('kavya@example.com');
      const token = (await login('kavya@example.com', 'Family2026').expect(200)).body.data.token;
      await change(token, { currentPassword: 'Family2026', newPassword: 'Kavya2027', confirmPassword: 'Kavya2027' }).expect(200);
      await login('kavya@example.com', 'Kavya2027').expect(200);
    });
  });

  describe('Google', () => {
    let verifier: GoogleVerifier;
    beforeEach(() => {
      verifier = app.get(GoogleVerifier);
    });
    afterEach(() => jest.restoreAllMocks());

    it('is refused when not configured', async () => {
      jest.spyOn(verifier, 'isConfigured').mockReturnValue(false);
      await api(app).post('/api/auth/google').send({ idToken: 'x' }).expect(406);
    });

    it('creates then signs in the same Google user', async () => {
      jest.spyOn(verifier, 'isConfigured').mockReturnValue(true);
      jest.spyOn(verifier, 'verify').mockResolvedValue({ sub: 'g-1', email: 'priya@gmail.com', emailVerified: true, name: 'Priya' });
      const first = await api(app).post('/api/auth/google').send({ idToken: 'x' }).expect(200);
      expect(first.body.data.isNewUser).toBe(true);
      const second = await api(app).post('/api/auth/google').send({ idToken: 'x' }).expect(200);
      expect(second.body.data.isNewUser).toBe(false);
      expect(second.body.data.user._id).toBe(first.body.data.user._id);
    });

    it('refuses an email that already has a password account', async () => {
      await createEmailUser('priya@gmail.com');
      jest.spyOn(verifier, 'isConfigured').mockReturnValue(true);
      jest.spyOn(verifier, 'verify').mockResolvedValue({ sub: 'g-2', email: 'priya@gmail.com', emailVerified: true, name: 'Priya' });
      await api(app).post('/api/auth/google').send({ idToken: 'x' }).expect(409);
    });

    it('invalid Google token → 401', async () => {
      jest.spyOn(verifier, 'isConfigured').mockReturnValue(true);
      jest.spyOn(verifier, 'verify').mockRejectedValue(new Error('bad token'));
      await api(app).post('/api/auth/google').send({ idToken: 'x' }).expect(401);
    });
  });

  describe('protected routes', () => {
    it('no token, bad token, expired token, deleted user → 401', async () => {
      await api(app).get('/api/users/me').expect(401);
      await api(app).get('/api/users/me').set('Authorization', 'garbage').expect(401);
      const expired = new JwtService().sign({ sub: '507f1f77bcf86cd799439011' }, { secret: config.jwtSecret, expiresIn: -10 });
      await api(app).get('/api/users/me').set('Authorization', expired).expect(401);
      const forged = new JwtService().sign({ sub: '507f1f77bcf86cd799439011' }, { secret: 'other-secret' });
      await api(app).get('/api/users/me').set('Authorization', forged).expect(401);
      const user = await signUp(app);
      await UserModel.deleteOne({ _id: user.userId });
      await api(app).get('/api/users/me').set('Authorization', user.token).expect(401);
    });

    it('accepts "Bearer <token>" as well as the raw token', async () => {
      const user = await signUp(app);
      await api(app).get('/api/users/me').set('Authorization', `Bearer ${user.token}`).expect(200);
      await api(app).get('/api/users/me').set('Authorization', user.token).expect(200);
    });
  });
});
