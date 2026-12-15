import { Injectable } from '@nestjs/common';
import messages from '../../shared/utils/messages';
import { sendBadRequest, sendConflict, sendForbidden, sendNotFound } from '../../shared/utils/response';
import { isValidObjectId } from '../../shared/utils/common';
import UserModel, { ADMIN_ROLE, USER_STATUS, USER_TYPE } from '../user/model/user.model';
import { normaliseName } from '../user/user.helpers';
import { createTempPassword } from './admin.helpers';
import { ADMIN_ACTION, AdminAuditService } from './adminAudit.service';

interface Actor {
  _id: any;
  email?: string;
}

const view = (u: any) => ({
  _id: u._id,
  name: u.name,
  email: u.email ?? null,
  adminRole: u.adminRole,
  status: u.status,
  mustChangePassword: !!u.mustChangePassword,
  lastLoginAt: u.lastLoginAt ?? null,
  createdAt: u.createdAt,
});

/** Who can use the admin console. Super admins only. There is always at least one super admin. */
@Injectable()
export class AdminAdminsService {
  constructor(private readonly audit: AdminAuditService) {}

  async list() {
    const admins = await UserModel.find({ userType: USER_TYPE.ADMIN, status: { $ne: USER_STATUS.DELETED } })
      .sort({ name: 1 })
      .lean();
    return { data: admins.map(view), msg: messages.admin.admins };
  }

  /**
   * An existing account becomes an admin and keeps its password. A new email gets an account with a
   * temporary password (shown once) that must be changed at the first sign-in.
   */
  async add(body: { email: string; name?: string; role: string }, actor: Actor, ip?: string) {
    const email = body.email.toLowerCase();
    const existing: any = await UserModel.findOne({ email }).lean();
    if (existing) {
      if (existing.status === USER_STATUS.DELETED) sendBadRequest(messages.admin.account_unavailable);
      if (existing.userType === USER_TYPE.ADMIN) sendConflict(messages.admin.already_admin);
      const updated = await UserModel.findByIdAndUpdate(
        existing._id,
        { $set: { userType: USER_TYPE.ADMIN, adminRole: body.role } },
        { new: true },
      ).lean();
      await this.audit.record({ actor, action: ADMIN_ACTION.ADMIN_ADDED, targetType: 'user', targetId: existing._id, details: { email, name: existing.name, role: body.role, newAccount: false }, ip });
      return { data: { admin: view(updated) }, msg: messages.admin.admin_added(existing.name) };
    }

    const name = normaliseName(body.name);
    if (!name) sendBadRequest(messages.admin.name_needed);
    const { tempPassword, passwordHash, expiresAt } = await createTempPassword();
    let created: any;
    try {
      created = await UserModel.create({
        name,
        email,
        emailVerified: true,
        passwordHash,
        mustChangePassword: true,
        tempPasswordExpiresAt: expiresAt,
        userType: USER_TYPE.ADMIN,
        adminRole: body.role,
        authProviders: ['email'],
      });
    } catch (error: any) {
      if (error?.code === 11000) sendConflict(messages.admin.already_admin);
      throw error;
    }
    try {
      await this.audit.record({ actor, action: ADMIN_ACTION.ADMIN_ADDED, targetType: 'user', targetId: created._id, details: { email, name, role: body.role, newAccount: true }, ip });
    } catch (error) {
      await UserModel.deleteOne({ _id: created._id });
      throw error;
    }
    return {
      data: { admin: view(created.toObject()), tempPassword, tempPasswordExpiresAt: expiresAt },
      msg: messages.admin.admin_created(name),
    };
  }

  private async findAdmin(id: string, actor: Actor) {
    if (!isValidObjectId(id)) sendBadRequest(messages.common.invalid_id);
    if (String(id) === String(actor._id)) sendForbidden(messages.admin.not_on_yourself);
    const admin: any = await UserModel.findOne({ _id: id, userType: USER_TYPE.ADMIN, status: { $ne: USER_STATUS.DELETED } }).lean();
    if (!admin) sendNotFound(messages.admin.admin_not_found);
    return admin;
  }

  /** Leaving no super admin behind is refused. */
  private async assertAnotherSuperAdmin(admin: any) {
    if (admin.adminRole !== ADMIN_ROLE.SUPER_ADMIN) return;
    const others = await UserModel.countDocuments({
      _id: { $ne: admin._id },
      userType: USER_TYPE.ADMIN,
      adminRole: ADMIN_ROLE.SUPER_ADMIN,
      status: USER_STATUS.ACTIVE,
    });
    if (others === 0) sendBadRequest(messages.admin.last_super_admin);
  }

  async changeRole(id: string, role: string, actor: Actor, ip?: string) {
    const admin = await this.findAdmin(id, actor);
    if (admin.adminRole === role) return { data: view(admin), msg: messages.admin.role_changed(admin.name) };
    if (role !== ADMIN_ROLE.SUPER_ADMIN) await this.assertAnotherSuperAdmin(admin);
    const updated = await UserModel.findByIdAndUpdate(admin._id, { $set: { adminRole: role } }, { new: true }).lean();
    await this.audit.record({ actor, action: ADMIN_ACTION.ADMIN_ROLE_CHANGED, targetType: 'user', targetId: admin._id, details: { email: admin.email, name: admin.name, from: admin.adminRole, to: role }, ip });
    return { data: view(updated), msg: messages.admin.role_changed(admin.name) };
  }

  /** Removes admin rights; the account stays as a normal family account. */
  async remove(id: string, actor: Actor, ip?: string) {
    const admin = await this.findAdmin(id, actor);
    await this.assertAnotherSuperAdmin(admin);
    await UserModel.updateOne({ _id: admin._id }, { $set: { userType: USER_TYPE.USER, adminRole: null } });
    await this.audit.record({ actor, action: ADMIN_ACTION.ADMIN_REMOVED, targetType: 'user', targetId: admin._id, details: { email: admin.email, name: admin.name, role: admin.adminRole }, ip });
    return { data: {}, msg: messages.admin.admin_removed(admin.name) };
  }
}
