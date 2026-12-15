import { Injectable } from '@nestjs/common';
import messages from '../../shared/utils/messages';
import { sendBadRequest, sendForbidden } from '../../shared/utils/response';
import { permissionsForRole, TreeRole } from '../../fixtures/permissions';
import MembershipModel from '../trees/model/membership.model';
import UserModel, { USER_STATUS } from './model/user.model';
import { isValidTimeZone, maskPhone, normaliseName } from './user.helpers';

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
    mustChangePassword: !!user.mustChangePassword,
    createdAt: user.createdAt,
  };
}

@Injectable()
export class UserService {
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
