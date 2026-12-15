import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import config from '../../config/config';
import { NotifierService } from '../../shared/notifier/notifier.service';
import messages from '../../shared/utils/messages';
import {
  sendAccountBlocked,
  sendBadRequest,
  sendConflict,
  sendError,
  sendForbidden,
  sendTooManyRequests,
  sendUnauthorized,
} from '../../shared/utils/response';
import UserModel, { IUser, USER_STATUS, USER_TYPE } from '../user/model/user.model';
import { publicUser } from '../user/user.service';
import {
  checkPassword,
  generateOtp,
  generateToken,
  hashSecret,
  normaliseName,
  normalisePhone,
  safeEqual,
} from '../user/user.helpers';
import AccessRequestModel, { ACCESS_REQUEST_STATUS } from './model/accessRequest.model';
import AuthTokenModel, { AUTH_TOKEN_TYPE } from './model/authToken.model';
import OtpModel from './model/otp.model';
import PasswordResetRequestModel, { PASSWORD_RESET_STATUS } from './model/passwordResetRequest.model';
import { GoogleVerifier } from './google.verifier';

const OTP = { ttlMs: 5 * 60 * 1000, resendMs: 30 * 1000, maxPerHour: 5, maxAttempts: 5, lockMs: 15 * 60 * 1000 };
const LOGIN = { maxFailures: 10, lockMs: 15 * 60 * 1000 };
const TOKEN_TTL = { verifyEmail: 24 * 60 * 60 * 1000, resetPassword: 30 * 60 * 1000 };

const minutesLeft = (until: Date) => Math.max(1, Math.ceil((until.getTime() - Date.now()) / 60000));

/** Signing in, requesting login, passwords and Google. Accounts themselves live in the user module. */
@Injectable()
export class AuthService {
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

  async completeSignIn(user: any, keepSignedIn: boolean, isNewUser: boolean, provider: string) {
    if (user.status === USER_STATUS.BLOCKED || user.status === USER_STATUS.DELETED) {
      sendAccountBlocked(messages.common.account_blocked);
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

    // Mobile sign-in is for existing accounts only: new people request login and an admin approves them.
    const user = await UserModel.findOne({ phone }).lean();
    if (!user) sendForbidden(messages.auth.no_account_for_phone);
    await OtpModel.updateOne({ _id: record._id }, { $set: { codeHash: null, attempts: 0 } });
    return this.completeSignIn(user, !!body.keepSignedIn, false, 'phone');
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

  /**
   * Checks an email and password, counting failures and locking after too many.
   * Returns the user (with passwordHash) or answers 401 with one generic message.
   */
  async checkCredentials(email: string, password: string) {
    const user: any = await UserModel.findOne({ email: email.toLowerCase() }).select('+passwordHash').lean();
    if (user?.loginLockedUntil && new Date(user.loginLockedUntil).getTime() > Date.now()) {
      sendTooManyRequests(messages.auth.login_locked(minutesLeft(new Date(user.loginLockedUntil))));
    }
    const ok = user?.passwordHash ? await bcrypt.compare(password, user.passwordHash) : false;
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
    if (user.mustChangePassword && user.tempPasswordExpiresAt && new Date(user.tempPasswordExpiresAt).getTime() < Date.now()) {
      sendForbidden(messages.auth.temp_password_expired);
    }
    return user;
  }

  async login(body: { email: string; password: string; keepSignedIn?: boolean }) {
    const user = await this.checkCredentials(body.email, body.password);
    if (!user.emailVerified) sendError(messages.auth.email_not_verified);
    return this.completeSignIn(user, !!body.keepSignedIn, false, 'email');
  }

  // ---------- request login (sign-up) ----------

  /** Saves a sign-up request. The account is created later, when an admin approves it. */
  async requestAccess(body: { name: string; email: string; phone: string; countryCode?: string }) {
    const phone = normalisePhone(body.phone, body.countryCode);
    if (!phone) sendBadRequest(messages.auth.phone_invalid);
    const email = body.email.toLowerCase();
    const name = normaliseName(body.name);
    if (await UserModel.exists({ email })) sendConflict(messages.auth.account_exists);
    if (await UserModel.exists({ phone })) sendConflict(messages.auth.phone_exists);
    const pending = { status: ACCESS_REQUEST_STATUS.PENDING };
    if (await AccessRequestModel.exists({ ...pending, $or: [{ email }, { phone }] })) {
      sendConflict(messages.auth.request_pending);
    }
    try {
      const request = await AccessRequestModel.create({ name, email, phone });
      return { data: { _id: request._id, name, email }, msg: messages.auth.access_requested };
    } catch (error: any) {
      // Two requests at the same moment: the unique index keeps only one open request.
      if (error?.code === 11000) sendConflict(messages.auth.request_pending);
      throw error;
    }
  }

  // ---------- change password (signed in) ----------

  async changePassword(
    userId: string,
    body: { currentPassword: string; newPassword: string; confirmPassword: string; keepSignedIn?: boolean },
  ) {
    if (body.newPassword !== body.confirmPassword) sendBadRequest(messages.auth.password_mismatch);
    this.assertPassword(body.newPassword);
    const user: any = await UserModel.findById(userId).select('+passwordHash').lean();
    const ok = user?.passwordHash ? await bcrypt.compare(body.currentPassword, user.passwordHash) : false;
    if (!ok) sendBadRequest(messages.auth.current_password_wrong);
    if (body.currentPassword === body.newPassword) sendBadRequest(messages.auth.password_same);
    const passwordHash = await bcrypt.hash(body.newPassword, config.saltRounds);
    // passwordChangedAt ends every older session; the caller gets a fresh token below.
    const fresh = await UserModel.findByIdAndUpdate(
      userId,
      {
        $set: { passwordHash, passwordChangedAt: new Date(), mustChangePassword: false, failedLogins: 0 },
        $unset: { tempPasswordExpiresAt: 1 },
      },
      { new: true },
    ).lean();
    return {
      data: { token: this.issueToken(fresh as any, body.keepSignedIn !== false), user: publicUser(fresh) },
      msg: messages.auth.password_changed,
    };
  }

  /**
   * "Forgot password": queues a request for a super admin, who sets a temporary password.
   * Always the same answer, so nobody can find out which emails have accounts. Only active
   * family accounts get a request (blocked and deleted accounts, and admins, are left out).
   */
  async requestPasswordHelp(email: string) {
    const user: any = await UserModel.findOne({ email: email.toLowerCase() }).select('_id email status userType').lean();
    const eligible =
      user &&
      user.userType === USER_TYPE.USER &&
      user.status !== USER_STATUS.BLOCKED &&
      user.status !== USER_STATUS.DELETED;
    if (eligible) {
      try {
        // Asking again while a request is waiting changes nothing.
        await PasswordResetRequestModel.updateOne(
          { user: user._id, status: PASSWORD_RESET_STATUS.PENDING },
          { $setOnInsert: { user: user._id, email: user.email } },
          { upsert: true },
        );
      } catch (error: any) {
        // Two at the same moment: the unique index already kept one.
        if (error?.code !== 11000) throw error;
      }
    }
    return { data: {}, msg: messages.auth.password_help_sent };
  }

  /** Emailed reset link. Not offered in the app for now (admins set temporary passwords), kept for later. */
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
          // A reset link also replaces a temporary password: no second "choose your password" step.
          mustChangePassword: false,
        },
        $unset: { tempPasswordExpiresAt: 1 },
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
}
