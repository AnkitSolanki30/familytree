import { Injectable } from '@nestjs/common';
import config from '../../config/config';
import { buildMeta, isValidObjectId, readPageQuery, searchRegex } from '../../shared/utils/common';
import messages from '../../shared/utils/messages';
import { sendBadRequest, sendConflict, sendForbidden, sendNotFound } from '../../shared/utils/response';
import AccessRequestModel from '../auth/model/accessRequest.model';
import PasswordResetRequestModel, { PASSWORD_RESET_STATUS } from '../auth/model/passwordResetRequest.model';
import MembershipModel from '../trees/model/membership.model';
import UserModel, { USER_STATUS, USER_TYPE } from '../user/model/user.model';
import { maskPhone } from '../user/user.helpers';
import { createTempPassword, sessionCutoff } from './admin.helpers';
import { ADMIN_ACTION, AdminAuditService } from './adminAudit.service';

const LIST_FIELDS =
  'name email phone status authProviders userType adminRole mustChangePassword tempPasswordExpiresAt lastLoginAt createdAt';

interface Actor {
  _id: any;
  email?: string;
}

/** What the admin console shows about a person: account facts only, never tree contents. */
function adminView(user: any, treesCount?: number) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email ?? null,
    phone: user.phone ?? null,
    phoneMasked: maskPhone(user.phone),
    status: user.status,
    authProviders: user.authProviders ?? [],
    userType: user.userType,
    adminRole: user.adminRole ?? null,
    mustChangePassword: !!user.mustChangePassword,
    tempPasswordExpiresAt: user.tempPasswordExpiresAt ?? null,
    lastLoginAt: user.lastLoginAt ?? null,
    createdAt: user.createdAt,
    ...(treesCount !== undefined ? { treesCount } : {}),
  };
}

@Injectable()
export class AdminUsersService {
  constructor(private readonly audit: AdminAuditService) {}

  async list(query: Record<string, any>) {
    const { page, limit, skip, search } = readPageQuery(query, {
      size: config.pagination.size,
      maxSize: config.pagination.maxSize,
      sortBy: '-createdAt',
    });
    const filter: Record<string, any> = { status: { $ne: USER_STATUS.DELETED } };
    if (query.filter === 'mustChangePassword') filter.mustChangePassword = true;
    if (query.filter === 'blocked') filter.status = USER_STATUS.BLOCKED;
    if (search.trim()) {
      const rx = searchRegex(search);
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    }
    const [users, total] = await Promise.all([
      UserModel.find(filter).select(LIST_FIELDS).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      UserModel.countDocuments(filter),
    ]);
    const counts = await MembershipModel.aggregate([
      { $match: { user: { $in: users.map((u) => u._id) }, isDeleted: false } },
      { $group: { _id: '$user', count: { $sum: 1 } } },
    ]);
    const byUser = new Map(counts.map((c) => [String(c._id), c.count]));
    return {
      data: users.map((u) => adminView(u, byUser.get(String(u._id)) ?? 0)),
      meta: buildMeta(page, limit, total),
      msg: messages.admin.users,
    };
  }

  private async find(id: string) {
    if (!isValidObjectId(id)) sendBadRequest(messages.common.invalid_id);
    const user: any = await UserModel.findById(id).lean();
    if (!user || user.status === USER_STATUS.DELETED) sendNotFound(messages.admin.user_not_found);
    return user;
  }

  /** Actions on family accounts only: never on yourself, and admin accounts are managed on the Admins page. */
  private async findTarget(id: string, actor: Actor) {
    const user = await this.find(id);
    if (String(user._id) === String(actor._id)) sendForbidden(messages.admin.not_on_yourself);
    if (user.userType === USER_TYPE.ADMIN) sendForbidden(messages.admin.manage_admins_elsewhere);
    return user;
  }

  async details(id: string) {
    const user = await this.find(id);
    const [memberships, request] = await Promise.all([
      MembershipModel.find({ user: user._id, isDeleted: false })
        .populate({ path: 'tree', select: 'name isDeleted', match: { isDeleted: false } })
        .lean(),
      AccessRequestModel.findOne({ user: user._id }).populate('reviewedBy', 'name email').lean(),
    ]);
    const trees = memberships
      .filter((m: any) => m.tree)
      .map((m: any) => ({ _id: m.tree._id, name: m.tree.name, role: m.role }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return {
      data: {
        ...adminView(user, trees.length),
        language: user.language,
        timeZone: user.timeZone,
        sessionsValidAfter: user.sessionsValidAfter ?? null,
        approvedBy: (request as any)?.reviewedBy ?? null,
        approvedAt: (request as any)?.reviewedAt ?? null,
        trees,
      },
      msg: messages.admin.user,
    };
  }

  async signOutEverywhere(id: string, actor: Actor, ip?: string) {
    const user = await this.findTarget(id, actor);
    await UserModel.updateOne({ _id: user._id }, { $set: { sessionsValidAfter: sessionCutoff() } });
    await this.audit.record({ actor, action: ADMIN_ACTION.USER_SIGNED_OUT, targetType: 'user', targetId: user._id, details: { email: user.email ?? null, name: user.name }, ip });
    return { data: {}, msg: messages.admin.signed_out_everywhere(user.name) };
  }

  /**
   * A new temporary password (forgotten password while email is not set up). Ends every session and
   * makes the person choose their own password at the next sign-in. Shown to the admin once.
   */
  /**
   * New temporary password, returned once. Also closes any waiting "forgot password" request
   * for this person, since it has now been answered. extraDetails go into the audit row.
   */
  async issueTempPassword(id: string, actor: Actor, ip?: string, extraDetails: Record<string, any> = {}) {
    const user = await this.findTarget(id, actor);
    if (!user.email) sendBadRequest(messages.admin.no_email);
    const { tempPassword, passwordHash, expiresAt } = await createTempPassword();
    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: {
          passwordHash,
          mustChangePassword: true,
          tempPasswordExpiresAt: expiresAt,
          passwordChangedAt: new Date(),
          emailVerified: true,
          failedLogins: 0,
          loginLockedUntil: null,
        },
        $addToSet: { authProviders: 'email' },
      },
    );
    await this.audit.record({
      actor,
      action: ADMIN_ACTION.USER_TEMP_PASSWORD,
      targetType: 'user',
      targetId: user._id,
      details: { email: user.email, name: user.name, tempPasswordExpiresAt: expiresAt, ...extraDetails },
      ip,
    });
    await PasswordResetRequestModel.updateMany(
      { user: user._id, status: PASSWORD_RESET_STATUS.PENDING },
      { $set: { status: PASSWORD_RESET_STATUS.DONE, handledBy: actor._id, handledAt: new Date() } },
    );
    return { data: { tempPassword, tempPasswordExpiresAt: expiresAt }, msg: messages.admin.temp_password_issued(user.name) };
  }

  /** Blocked people are refused at once on every request (the auth guard checks the status). */
  async block(id: string, actor: Actor, ip?: string) {
    const user = await this.findTarget(id, actor);
    const updated = await UserModel.findOneAndUpdate(
      { _id: user._id, status: { $nin: [USER_STATUS.BLOCKED, USER_STATUS.DELETED] } },
      { $set: { status: USER_STATUS.BLOCKED } },
      { new: true },
    ).lean();
    if (!updated) sendConflict(messages.admin.already_blocked);
    await this.audit.record({ actor, action: ADMIN_ACTION.USER_BLOCKED, targetType: 'user', targetId: user._id, details: { email: user.email ?? null, name: user.name, previousStatus: user.status }, ip });
    return { data: adminView(updated), msg: messages.admin.blocked(user.name) };
  }

  async unblock(id: string, actor: Actor, ip?: string) {
    const user = await this.findTarget(id, actor);
    const updated = await UserModel.findOneAndUpdate(
      { _id: user._id, status: USER_STATUS.BLOCKED },
      { $set: { status: USER_STATUS.ACTIVE } },
      { new: true },
    ).lean();
    if (!updated) sendConflict(messages.admin.not_blocked);
    await this.audit.record({ actor, action: ADMIN_ACTION.USER_UNBLOCKED, targetType: 'user', targetId: user._id, details: { email: user.email ?? null, name: user.name }, ip });
    return { data: adminView(updated), msg: messages.admin.unblocked(user.name) };
  }
}
