import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { GoogleVerifier } from '../src/modules/user/google.verifier';
import AuthTokenModel from '../src/modules/user/model/authToken.model';
import OtpModel from '../src/modules/user/model/otp.model';
import UserModel from '../src/modules/user/model/user.model';
import config from '../src/config/config';
import { allowOtpResend, api, nextPhone, signUp } from './helpers';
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
    it('signs up a new user: code → needs name → account created', async () => {
      const phone = nextPhone();
      const sent = await api(app).post('/api/auth/otp/request').send({ phone }).expect(200);
      expect(sent.body.msg).toMatch(/6-digit code/);
      expect(sent.body.data).toMatchObject({ phone: `+91${phone}`, expiresIn: 300, resendIn: 30 });
      expect(sent.body.data.devCode).toMatch(/^\d{6}$/);

      const needName = await api(app)
        .post('/api/auth/otp/verify')
        .send({ phone, otp: sent.body.data.devCode })
        .expect(200);
      expect(needName.body.data).toEqual({ needsName: true });

      const done = await api(app)
        .post('/api/auth/otp/verify')
        .send({ phone, otp: sent.body.data.devCode, name: '  Arjun   Sharma ' })
        .expect(200);
      expect(done.body.data.isNewUser).toBe(true);
      expect(done.body.data.user).toMatchObject({ name: 'Arjun Sharma', phone: `+91${phone}` });
      expect(done.body.data.user.passwordHash).toBeUndefined();
      expect(done.body.data.token).toBeTruthy();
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
    const register = (email = 'arjun@example.com', password = 'Family2026') =>
      api(app).post('/api/auth/register').send({ name: 'Arjun', email, password });

    it('register → verify link → signed in; then login works', async () => {
      const reg = await register().expect(201);
      expect(reg.body.msg).toMatch(/check your email/);
      expect(reg.body.data.devToken).toMatch(/^[a-f0-9]{64}$/);

      await api(app).post('/api/auth/login').send({ email: 'arjun@example.com', password: 'Family2026' }).expect(406);

      const verified = await api(app).get(`/api/auth/verify-email?token=${reg.body.data.devToken}`).expect(200);
      expect(verified.body.data.user.emailVerified).toBe(true);
      expect(verified.body.data.token).toBeTruthy();
      await api(app).get(`/api/auth/verify-email?token=${reg.body.data.devToken}`).expect(400);

      const login = await api(app)
        .post('/api/auth/login')
        .send({ email: 'ARJUN@example.com', password: 'Family2026' })
        .expect(200);
      expect(login.body.data.user.email).toBe('arjun@example.com');
    });

    it('validates fields and password rules', async () => {
      expect((await register('not-an-email').expect(400)).body.message).toBe('Enter a valid email');
      expect((await register('a@b.co', 'short1').expect(400)).body.message).toMatch(/at least 8 characters/);
      expect((await register('a@b.co', 'Password123').expect(400)).body.message).toMatch(/too common/);
      await api(app).post('/api/auth/register').send({ email: 'a@b.co', password: 'Family2026' }).expect(400);
      await api(app)
        .post('/api/auth/register')
        .send({ name: 'A', email: 'a@b.co', password: 'Family2026', isAdmin: true })
        .expect(400);
    });

    it('verified email cannot register again; unverified sign-up is replaced', async () => {
      const first = await register().expect(201);
      const second = await register('arjun@example.com', 'Another2026').expect(201);
      // the first link is no longer valid
      await api(app).get(`/api/auth/verify-email?token=${first.body.data.devToken}`).expect(400);
      await api(app).get(`/api/auth/verify-email?token=${second.body.data.devToken}`).expect(200);
      const again = await register().expect(409);
      expect(again.body.message).toMatch(/already exists/);
      await api(app).post('/api/auth/login').send({ email: 'arjun@example.com', password: 'Another2026' }).expect(200);
    });

    it('wrong password gives one generic message; 10 failures lock sign-in', async () => {
      const reg = await register().expect(201);
      await api(app).get(`/api/auth/verify-email?token=${reg.body.data.devToken}`).expect(200);
      const wrong = await api(app).post('/api/auth/login').send({ email: 'arjun@example.com', password: 'Wrong2026' }).expect(401);
      const unknown = await api(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'Wrong2026' }).expect(401);
      expect(wrong.body.message).toBe(unknown.body.message);
      for (let i = 0; i < 9; i += 1) {
        await api(app).post('/api/auth/login').send({ email: 'arjun@example.com', password: 'Wrong2026' }).expect(401);
      }
      await api(app).post('/api/auth/login').send({ email: 'arjun@example.com', password: 'Family2026' }).expect(429);
    });

    it('resend verification and forgot password never reveal whether an account exists', async () => {
      const a = await api(app).post('/api/auth/resend-verification').send({ email: 'nobody@example.com' }).expect(200);
      const b = await api(app).post('/api/auth/forgot-password').send({ email: 'nobody@example.com' }).expect(200);
      expect(a.body.data).toEqual({});
      expect(b.body.data).toEqual({});
      await register().expect(201);
      const c = await api(app).post('/api/auth/resend-verification').send({ email: 'arjun@example.com' }).expect(200);
      expect(c.body.msg).toBe(a.body.msg);
    });

    it('reset password: link works once, old sessions end, new password works', async () => {
      const reg = await register().expect(201);
      const verified = await api(app).get(`/api/auth/verify-email?token=${reg.body.data.devToken}`).expect(200);
      const oldToken = verified.body.data.token;
      await new Promise((r) => setTimeout(r, 1100));

      const forgot = await api(app).post('/api/auth/forgot-password').send({ email: 'arjun@example.com' }).expect(200);
      const token = forgot.body.data.devToken;
      expect((await api(app).post('/api/auth/reset-password').send({ token, password: 'weak' }).expect(400)).body.message).toMatch(
        /at least 8/,
      );
      await api(app).post('/api/auth/reset-password').send({ token, password: 'NewFamily2027' }).expect(200);
      await api(app).post('/api/auth/reset-password').send({ token, password: 'NewFamily2028' }).expect(400);

      await api(app).get('/api/users/me').set('Authorization', oldToken).expect(401);
      await api(app).post('/api/auth/login').send({ email: 'arjun@example.com', password: 'Family2026' }).expect(401);
      await api(app).post('/api/auth/login').send({ email: 'arjun@example.com', password: 'NewFamily2027' }).expect(200);
    });

    it('expired reset link is refused', async () => {
      const reg = await register().expect(201);
      await api(app).get(`/api/auth/verify-email?token=${reg.body.data.devToken}`).expect(200);
      const forgot = await api(app).post('/api/auth/forgot-password').send({ email: 'arjun@example.com' }).expect(200);
      await AuthTokenModel.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
      await api(app).post('/api/auth/reset-password').send({ token: forgot.body.data.devToken, password: 'NewFamily2027' }).expect(400);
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
      const reg = await api(app).post('/api/auth/register').send({ name: 'Priya', email: 'priya@gmail.com', password: 'Family2026' });
      await api(app).get(`/api/auth/verify-email?token=${reg.body.data.devToken}`).expect(200);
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
