import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import config from '../../config/config';
import { buildMeta, isValidObjectId, readPageQuery, searchRegex } from '../../shared/utils/common';
import messages from '../../shared/utils/messages';
import { sendBadRequest, sendConflict, sendNotFound, sendUnauthorized } from '../../shared/utils/response';
import { AuthService } from '../auth/auth.service';
import AccessRequestModel, { ACCESS_REQUEST_STATUS } from '../auth/model/accessRequest.model';
import UserModel from '../user/model/user.model';
import { publicUser } from '../user/user.service';
import { isAdmin } from './admin.guard';
import { generateTempPassword, TEMP_PASSWORD_DAYS } from './admin.helpers';
import { ADMIN_ACTION, AdminAuditService } from './adminAudit.service';

const REQUEST_FIELDS = 'name email phone status reviewedBy reviewedAt rejectReason user createdAt';

/** What the admin app may know about an admin. */
export function adminUser(user: any) {
  return user ? { ...publicUser(user), userType: user.userType, adminRole: user.adminRole } : null;
}

interface Actor {
  _id: any;
  email?: string;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly authService: AuthService,
    private readonly audit: AdminAuditService,
  ) {}

  // ---------- sign in ----------

  /** Same password checks as the family site, but only admins get through. */
  async login(body: { email: string; password: string; keepSignedIn?: boolean }, ip?: string) {
    const user = await this.authService.checkCredentials(body.email, body.password);
    // Same message as a wrong password, so the console does not reveal which emails are admins.
    if (!isAdmin(user)) sendUnauthorized(messages.admin.not_admin);
    const result = await this.authService.completeSignIn(user, !!body.keepSignedIn, false, 'email');
    const fresh = await UserModel.findById(user._id).lean();
    await this.audit.record({ actor: user, action: ADMIN_ACTION.SIGNED_IN, targetType: 'user', targetId: user._id, ip });
    return { data: { token: result.data.token, user: adminUser(fresh) }, msg: messages.admin.signed_in };
  }

  async me(user: any) {
    return { data: adminUser(user), msg: messages.user.profile };
  }

  // ---------- access requests ----------

  async listRequests(query: Record<string, any>) {
    const { page, limit, skip, search } = readPageQuery(query, {
      size: config.pagination.size,
      maxSize: config.pagination.maxSize,
      sortBy: '-createdAt',
    });
    const status = query.status || ACCESS_REQUEST_STATUS.PENDING;
    const filter: Record<string, any> = { status };
    if (search.trim()) {
      const rx = searchRegex(search);
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    }
    const sort = status === ACCESS_REQUEST_STATUS.PENDING ? { createdAt: -1 } : { reviewedAt: -1 };
    const [data, total, counts] = await Promise.all([
      AccessRequestModel.find(filter)
        .select(REQUEST_FIELDS)
        .sort(sort as any)
        .skip(skip)
        .limit(limit)
        .populate('reviewedBy', 'name email')
        .lean(),
      AccessRequestModel.countDocuments(filter),
      AccessRequestModel.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);
    const summary = { pending: 0, approved: 0, rejected: 0 };
    for (const row of counts) summary[row._id] = row.count;
    return { data, meta: { ...buildMeta(page, limit, total), summary }, msg: messages.admin.requests };
  }

  /** Claims a pending request so two admins can never handle it twice. */
  private async claim(id: string, update: Record<string, any>) {
    if (!isValidObjectId(id)) sendBadRequest(messages.common.invalid_id);
    const request = await AccessRequestModel.findOneAndUpdate(
      { _id: id, status: ACCESS_REQUEST_STATUS.PENDING },
      { $set: update },
      { new: true },
    ).lean();
    if (!request) {
      if (await AccessRequestModel.exists({ _id: id })) sendConflict(messages.admin.request_handled);
      sendNotFound(messages.admin.request_not_found);
    }
    return request;
  }

  /**
   * Creates the account with a temporary password the admin shares. The password is returned
   * once here and only its hash is stored. The person must change it at first sign-in.
   */
  async approve(id: string, actor: Actor, ip?: string) {
    const reviewed = { reviewedBy: actor._id, reviewedAt: new Date() };
    const request = await this.claim(id, { status: ACCESS_REQUEST_STATUS.APPROVED, ...reviewed });
    const tempPassword = generateTempPassword();
    const expiresAt = new Date(Date.now() + TEMP_PASSWORD_DAYS * 24 * 60 * 60 * 1000);

    let user: any;
    try {
      user = await UserModel.create({
        name: request.name,
        email: request.email,
        phone: request.phone,
        // The admin vouched for this person, so the email does not need a separate check.
        emailVerified: true,
        passwordHash: await bcrypt.hash(tempPassword, config.saltRounds),
        mustChangePassword: true,
        tempPasswordExpiresAt: expiresAt,
        authProviders: ['email'],
      });
    } catch (error: any) {
      if (error?.code === 11000) {
        // Someone with this email or phone signed up another way meanwhile.
        await AccessRequestModel.updateOne(
          { _id: request._id },
          { $set: { status: ACCESS_REQUEST_STATUS.REJECTED, rejectReason: messages.admin.account_exists } },
        );
        sendConflict(messages.admin.account_exists);
      }
      await AccessRequestModel.updateOne(
        { _id: request._id },
        { $set: { status: ACCESS_REQUEST_STATUS.PENDING }, $unset: { reviewedBy: 1, reviewedAt: 1 } },
      );
      throw error;
    }

    try {
      await AccessRequestModel.updateOne({ _id: request._id }, { $set: { user: user._id } });
      await this.audit.record({
        actor,
        action: ADMIN_ACTION.REQUEST_APPROVED,
        targetType: 'accessRequest',
        targetId: request._id,
        details: { email: request.email, userId: String(user._id), tempPasswordExpiresAt: expiresAt },
        ip,
      });
    } catch (error) {
      // No audit row, no approval: undo so the admin can simply try again.
      await UserModel.deleteOne({ _id: user._id });
      await AccessRequestModel.updateOne(
        { _id: request._id },
        { $set: { status: ACCESS_REQUEST_STATUS.PENDING }, $unset: { reviewedBy: 1, reviewedAt: 1, user: 1 } },
      );
      throw error;
    }

    return {
      data: {
        request: { ...request, user: user._id },
        user: publicUser(user.toObject()),
        tempPassword,
        tempPasswordExpiresAt: expiresAt,
      },
      msg: messages.admin.approved(request.name),
    };
  }

  async reject(id: string, body: { reason?: string }, actor: Actor, ip?: string) {
    const update: Record<string, any> = {
      status: ACCESS_REQUEST_STATUS.REJECTED,
      reviewedBy: actor._id,
      reviewedAt: new Date(),
    };
    if (body.reason) update.rejectReason = body.reason;
    const request = await this.claim(id, update);
    try {
      await this.audit.record({
        actor,
        action: ADMIN_ACTION.REQUEST_REJECTED,
        targetType: 'accessRequest',
        targetId: request._id,
        details: { email: request.email, reason: body.reason ?? null },
        ip,
      });
    } catch (error) {
      await AccessRequestModel.updateOne(
        { _id: request._id },
        { $set: { status: ACCESS_REQUEST_STATUS.PENDING }, $unset: { reviewedBy: 1, reviewedAt: 1, rejectReason: 1 } },
      );
      throw error;
    }
    return { data: request, msg: messages.admin.rejected };
  }
}
