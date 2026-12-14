import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import config from '../../config/config';
import { NotifierService } from '../../shared/notifier/notifier.service';
import messages from '../../shared/utils/messages';
import {
  sendBadRequest,
  sendConflict,
  sendError,
  sendForbidden,
  sendTooManyRequests,
  sendUnauthorized,
} from '../../shared/utils/response';
import { permissionsForRole, TreeRole } from '../../fixtures/permissions';
import MembershipModel from '../trees/model/membership.model';
import AuthTokenModel, { AUTH_TOKEN_TYPE } from './model/authToken.model';
import OtpModel from './model/otp.model';
import UserModel, { IUser, USER_STATUS } from './model/user.model';
import { GoogleVerifier } from './google.verifier';
import {
  checkPassword,
  generateOtp,
  generateToken,
  hashSecret,
  isValidTimeZone,
  maskPhone,
  normaliseName,
  normalisePhone,
  safeEqual,
} from './user.helpers';

const OTP = { ttlMs: 5 * 60 * 1000, resendMs: 30 * 1000, maxPerHour: 5, maxAttempts: 5, lockMs: 15 * 60 * 1000 };
const LOGIN = { maxFailures: 10, lockMs: 15 * 60 * 1000 };
const TOKEN_TTL = { verifyEmail: 24 * 60 * 60 * 1000, resetPassword: 30 * 60 * 1000 };

const minutesLeft = (until: Date) => Math.max(1, Math.ceil((until.getTime() - Date.now()) / 60000));

/** Public view of a user (never includes secrets). */
export function publicUser(user: any) {
  if (!user) return null;
  return {
    _id: user._id,
    name: user.name,
    phone: user.phone ?? null,
    phoneMasked: maskPhone(user.phone),
    email: user.email ?? null,
    emailVerified: !!user.emailVerified,
    authProviders: user.authProviders ?? [],
    language: user.language,
    timeZone: user.timeZone,
    dateFormat: user.dateFormat,
    onboarding: user.onboarding ?? { step: 0, completed: false },
    lastTreeId: user.lastTreeId ?? null,
    status: user.status,
    createdAt: user.createdAt,
  };
}

@Injectable()
export class UserService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly notifier: NotifierService,
    private readonly googleVerifier: GoogleVerifier,
  ) {}

  // ---------- tokens ----------

  private issueToken(user: IUser, keepSignedIn: boolean): string {
    return this.jwtService.sign(
      { sub: String(user._id) },
      { secret: config.jwtSecret, expiresIn: keepSignedIn ? config.jwt.longExpiry : config.jwt.shortExpiry },
    );
  }

  private async completeSignIn(user: any, keepSignedIn: boolean, isNewUser: boolean, provider: string) {
    if (user.status === USER_STATUS.BLOCKED || user.status === USER_STATUS.DELETED) {
      sendForbidden(messages.common.account_blocked);
    }
    let msg = isNewUser ? messages.auth.signed_up : messages.auth.signed_in;
    const update: Record<string, any> = { lastLoginAt: new Date(), failedLogins: 0, loginLockedUntil: null };
    if (user.status === USER_STATUS.PENDING_DELETION) {
      update.status = USER_STATUS.ACTIVE;
      update.deletionRequestedAt = null;
      msg = messages.auth.deletion_cancelled;
    }
    const fresh = await UserModel.findByIdAndUpdate(
      user._id,
      { $set: update, $addToSet: { authProviders: provider } },
      { new: true },
    ).lean();
    return { data: { token: this.issueToken(fresh as any, !!keepSignedIn), user: publicUser(fresh), isNewUser }, msg };
  }

  // ---------- mobile OTP ----------

  async requestOtp(body: { phone: string; countryCode?: string }) {
    const phone = normalisePhone(body.phone, body.countryCode);
    if (!phone) sendBadRequest(messages.auth.phone_invalid);
    const now = Date.now();
    const record = await OtpModel.findOne({ phone });
    if (record?.lockedUntil && record.lockedUntil.getTime() > now) {
      sendTooManyRequests(messages.auth.otp_locked(minutesLeft(record.lockedUntil)));
    }
    const recent = (record?.sentAt ?? []).filter((d) => now - d.getTime() < 60 * 60 * 1000);
    const last = recent[recent.length - 1];
    if (last && now - last.getTime() < OTP.resendMs) {
      sendTooManyRequests(messages.auth.otp_wait(Math.ceil((OTP.resendMs - (now - last.getTime())) / 1000)));
    }
    if (recent.length >= OTP.maxPerHour) sendTooManyRequests(messages.auth.otp_hourly_limit);

    const code = generateOtp();
    await OtpModel.updateOne(
      { phone },
      {
        $set: {
          codeHash: hashSecret(`${phone}:${code}`, config.jwtSecret),
          expiresAt: new Date(now + OTP.ttlMs),
          attempts: 0,
          lockedUntil: null,
          sentAt: [...recent, new Date(now)],
        },
      },
      { upsert: true },
    );
    await this.notifier.sendSms(phone, `${code} is your FamilyTree code. It expires in 5 minutes. Do not share it.`);
    const data: Record<string, any> = { phone, expiresIn: OTP.ttlMs / 1000, resendIn: OTP.resendMs / 1000 };
    if (config.exposeDevCodes) data.devCode = code;
    return { data, msg: messages.auth.otp_sent };
  }

  async verifyOtp(body: { phone: string; countryCode?: string; otp: string; name?: string; keepSignedIn?: boolean }) {
    const phone = normalisePhone(body.phone, body.countryCode);
    if (!phone) sendBadRequest(messages.auth.phone_invalid);
    const now = Date.now();
    const record = await OtpModel.findOne({ phone });
    if (record?.lockedUntil && record.lockedUntil.getTime() > now) {
      sendTooManyRequests(messages.auth.otp_locked(minutesLeft(record.lockedUntil)));
    }
    if (!record?.codeHash || !record.expiresAt || record.expiresAt.getTime() < now) {
      sendBadRequest(messages.auth.otp_expired);
    }
    const ok = safeEqual(record.codeHash, hashSecret(`${phone}:${body.otp}`, config.jwtSecret));
    if (!ok) {
      const attempts = record.attempts + 1;
      if (attempts >= OTP.maxAttempts) {
        await OtpModel.updateOne(
          { _id: record._id },
          { $set: { attempts, codeHash: null, lockedUntil: new Date(now + OTP.lockMs) } },
        );
        sendTooManyRequests(messages.auth.otp_locked(OTP.lockMs / 60000));
      }
      await OtpModel.updateOne({ _id: record._id }, { $set: { attempts } });
      sendBadRequest(messages.auth.otp_wrong(OTP.maxAttempts - attempts));
    }

    let user = await UserModel.findOne({ phone }).lean();
    let isNewUser = false;
    if (!user) {
      const name = normaliseName(body.name);
      // Correct code but we still need a name: keep the code valid so the client can resend with a name.
      if (!name) return { data: { needsName: true }, msg: messages.auth.name_needed };
      user = (await UserModel.create({ name, phone, authProviders: ['phone'] })).toObject();
      isNewUser = true;
    }
    await OtpModel.updateOne({ _id: record._id }, { $set: { codeHash: null, attempts: 0 } });
    return this.completeSignIn(user, !!body.keepSignedIn, isNewUser, 'phone');
  }

  // ---------- email + password ----------

  private assertPassword(password: string) {
    const problem = checkPassword(password);
    if (problem === 'rules') sendBadRequest(messages.auth.password_rules);
    if (problem === 'common') sendBadRequest(messages.auth.password_common);
  }

  private async createAuthToken(userId: any, type: string, ttlMs: number): Promise<string> {
    await AuthTokenModel.updateMany({ user: userId, type, usedAt: null }, { $set: { usedAt: new Date() } });
    const token = generateToken();
    await AuthTokenModel.create({
      user: userId,
      type,
      tokenHash: hashSecret(token, config.jwtSecret),
      expiresAt: new Date(Date.now() + ttlMs),
    });
    return token;
  }

  private async consumeAuthToken(token: string, type: string) {
    const record = await AuthTokenModel.findOneAndUpdate(
      { tokenHash: hashSecret(token, config.jwtSecret), type, usedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { usedAt: new Date() } },
      { new: true },
    );
    if (!record) sendBadRequest(messages.auth.link_invalid);
    return record;
  }

  private async sendVerification(user: any) {
    const token = await this.createAuthToken(user._id, AUTH_TOKEN_TYPE.VERIFY_EMAIL, TOKEN_TTL.verifyEmail);
    const link = `${config.webAppUrl}/auth/verify-email?token=${token}`;
    await this.notifier.sendEmail({
      to: user.email,
      subject: 'Verify your email for FamilyTree',
      template: 'verifyEmail',
      data: { name: user.name, link },
    });
    return token;
  }

  async register(body: { name: string; email: string; password: string }) {
    this.assertPassword(body.password);
    const email = body.email.toLowerCase();
    const name = normaliseName(body.name);
    const passwordHash = await bcrypt.hash(body.password, config.saltRounds);
    let user: any = await UserModel.findOne({ email }).lean();
    if (user?.emailVerified) sendConflict(messages.auth.account_exists);
    if (user) {
      // Unverified account: whoever proves the email owns it, so the latest sign-up wins.
      user = await UserModel.findByIdAndUpdate(user._id, { $set: { name, passwordHash } }, { new: true }).lean();
    } else {
      user = (await UserModel.create({ name, email, passwordHash, authProviders: ['email'] })).toObject();
    }
    const token = await this.sendVerification(user);
    const data: Record<string, any> = { email };
    if (config.exposeDevCodes) data.devToken = token;
    return { data, msg: messages.auth.registered };
  }

  async verifyEmail(token: string) {
    const record = await this.consumeAuthToken(token, AUTH_TOKEN_TYPE.VERIFY_EMAIL);
    const user = await UserModel.findByIdAndUpdate(record.user, { $set: { emailVerified: true } }, { new: true }).lean();
    if (!user) sendBadRequest(messages.auth.link_invalid);
    const result = await this.completeSignIn(user, false, false, 'email');
    return { ...result, msg: messages.auth.email_verified };
  }

  async resendVerification(email: string) {
    const user: any = await UserModel.findOne({ email: email.toLowerCase(), emailVerified: false }).lean();
    const data: Record<string, any> = {};
    if (user) {
      const token = await this.sendVerification(user);
      if (config.exposeDevCodes) data.devToken = token;
    }
    return { data, msg: messages.auth.verification_sent };
  }

  async login(body: { email: string; password: string; keepSignedIn?: boolean }) {
    const user: any = await UserModel.findOne({ email: body.email.toLowerCase() }).select('+passwordHash').lean();
    if (user?.loginLockedUntil && new Date(user.loginLockedUntil).getTime() > Date.now()) {
      sendTooManyRequests(messages.auth.login_locked(minutesLeft(new Date(user.loginLockedUntil))));
    }
    const ok = user?.passwordHash ? await bcrypt.compare(body.password, user.passwordHash) : false;
    if (!ok) {
      if (user) {
        const failures = (user.failedLogins || 0) + 1;
        const update: Record<string, any> = { failedLogins: failures };
        if (failures >= LOGIN.maxFailures) {
          update.failedLogins = 0;
          update.loginLockedUntil = new Date(Date.now() + LOGIN.lockMs);
        }
        await UserModel.updateOne({ _id: user._id }, { $set: update });
      }
      sendUnauthorized(messages.auth.wrong_credentials);
    }
    if (!user.emailVerified) sendError(messages.auth.email_not_verified);
    return this.completeSignIn(user, !!body.keepSignedIn, false, 'email');
  }

  async forgotPassword(email: string) {
    const user: any = await UserModel.findOne({ email: email.toLowerCase() }).lean();
    const data: Record<string, any> = {};
    if (user && user.status !== USER_STATUS.DELETED) {
      const token = await this.createAuthToken(user._id, AUTH_TOKEN_TYPE.RESET_PASSWORD, TOKEN_TTL.resetPassword);
      const link = `${config.webAppUrl}/auth/reset-password?token=${token}`;
      await this.notifier.sendEmail({
        to: user.email,
        subject: 'Reset your FamilyTree password',
        template: 'resetPassword',
        data: { name: user.name, link },
      });
      if (config.exposeDevCodes) data.devToken = token;
    }
    return { data, msg: messages.auth.reset_sent };
  }

  async resetPassword(token: string, password: string) {
    this.assertPassword(password);
    const record = await this.consumeAuthToken(token, AUTH_TOKEN_TYPE.RESET_PASSWORD);
    const passwordHash = await bcrypt.hash(password, config.saltRounds);
    await UserModel.updateOne(
      { _id: record.user },
      {
        $set: {
          passwordHash,
          passwordChangedAt: new Date(),
          emailVerified: true,
          failedLogins: 0,
          loginLockedUntil: null,
        },
        $addToSet: { authProviders: 'email' },
      },
    );
    return { data: {}, msg: messages.auth.password_reset };
  }

  // ---------- Google ----------

  async google(body: { idToken: string; keepSignedIn?: boolean }) {
    if (!this.googleVerifier.isConfigured()) sendError(messages.auth.google_not_configured);
    let profile;
    try {
      profile = await this.googleVerifier.verify(body.idToken);
    } catch {
      sendUnauthorized(messages.auth.google_failed);
    }
    let user: any = await UserModel.findOne({ googleId: profile.sub }).lean();
    let isNewUser = false;
    if (!user && profile.email) {
      const byEmail: any = await UserModel.findOne({ email: profile.email.toLowerCase() }).select('+passwordHash').lean();
      if (byEmail?.passwordHash) sendConflict(messages.auth.google_use_password);
      if (byEmail) {
        user = await UserModel.findByIdAndUpdate(
          byEmail._id,
          { $set: { googleId: profile.sub, emailVerified: byEmail.emailVerified || profile.emailVerified } },
          { new: true },
        ).lean();
      }
    }
    if (!user) {
      user = (
        await UserModel.create({
          name: normaliseName(profile.name) || 'Family member',
          email: profile.email?.toLowerCase(),
          emailVerified: profile.emailVerified,
          googleId: profile.sub,
          authProviders: ['google'],
        })
      ).toObject();
      isNewUser = true;
    }
    return this.completeSignIn(user, !!body.keepSignedIn, isNewUser, 'google');
  }

  // ---------- my account ----------

  async getMe(userId: string) {
    const user = await UserModel.findById(userId).lean();
    const memberships = await MembershipModel.find({ user: userId, isDeleted: false })
      .populate({ path: 'tree', select: 'name isDeleted peopleCount', match: { isDeleted: false } })
      .lean();
    const trees = memberships
      .filter((m: any) => m.tree)
      .map((m: any) => ({
        _id: m.tree._id,
        name: m.tree.name,
        role: m.role,
        permissions: permissionsForRole(m.role as TreeRole),
        peopleCount: m.tree.peopleCount,
        personId: m.person ?? null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return { data: { user: publicUser(user), trees }, msg: messages.user.profile };
  }

  async updateMe(userId: string, body: Record<string, any>) {
    const update: Record<string, any> = {};
    if (body.name !== undefined) update.name = normaliseName(body.name);
    if (body.language !== undefined) update.language = body.language;
    if (body.dateFormat !== undefined) update.dateFormat = body.dateFormat;
    if (body.timeZone !== undefined) {
      if (!isValidTimeZone(body.timeZone)) sendBadRequest(messages.user.timezone_invalid);
      update.timeZone = body.timeZone;
    }
    const user = await UserModel.findByIdAndUpdate(userId, { $set: update }, { new: true }).lean();
    return { data: publicUser(user), msg: messages.user.updated };
  }

  async saveOnboarding(userId: string, body: { step?: number; treeId?: string; completed?: boolean }) {
    const update: Record<string, any> = {};
    if (body.step !== undefined) update['onboarding.step'] = body.step;
    if (body.completed !== undefined) update['onboarding.completed'] = body.completed;
    if (body.treeId !== undefined) {
      const member = await MembershipModel.exists({ user: userId, tree: body.treeId, isDeleted: false });
      if (!member) sendForbidden(messages.common.tree_no_access);
      update['onboarding.treeId'] = body.treeId;
    }
    const user = await UserModel.findByIdAndUpdate(userId, { $set: update }, { new: true }).lean();
    return { data: publicUser(user), msg: messages.user.onboarding_saved };
  }

  async requestDeletion(userId: string) {
    const user = await UserModel.findByIdAndUpdate(
      userId,
      { $set: { status: USER_STATUS.PENDING_DELETION, deletionRequestedAt: new Date() } },
      { new: true },
    ).lean();
    return { data: publicUser(user), msg: messages.user.deletion_scheduled };
  }
}
