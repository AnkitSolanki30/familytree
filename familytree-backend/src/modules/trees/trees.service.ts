import { Injectable } from '@nestjs/common';
import { permissionsForRole, TREE_ROLES, TreeRole } from '../../fixtures/permissions';
import { ActivityLogService } from '../activityLog/activityLog.service';
import { diffChanges } from '../activityLog/activityLog.helpers';
import { escapeRegex, isValidObjectId } from '../../shared/utils/common';
import messages from '../../shared/utils/messages';
import { sendBadRequest, sendConflict, sendForbidden, sendNotFound } from '../../shared/utils/response';
import UserModel from '../user/model/user.model';
import MembershipModel from './model/membership.model';
import TreeModel from './model/tree.model';
import { canRestore, daysLeftToRestore, planLimits } from './trees.helpers';

@Injectable()
export class TreesService {
  constructor(private readonly activity: ActivityLogService) {}

  private async assertNameFree(ownerId: string, name: string, exceptTreeId?: string) {
    const filter: Record<string, any> = {
      owner: ownerId,
      isDeleted: false,
      nameLower: { $regex: new RegExp(`^${escapeRegex(name.toLowerCase())}$`) },
    };
    if (exceptTreeId) filter._id = { $ne: exceptTreeId };
    if (await TreeModel.exists(filter)) sendConflict(messages.tree.name_taken);
  }

  private summary(tree: any, membership: any) {
    const limits = planLimits(tree.plan);
    return {
      _id: tree._id,
      name: tree.name,
      description: tree.description,
      homePerson: tree.homePerson ?? null,
      plan: tree.plan,
      visibility: tree.visibility,
      createdAt: tree.createdAt,
      role: membership.role,
      permissions: permissionsForRole(membership.role as TreeRole),
      myPerson: membership.person ?? null,
      myHomePerson: membership.homePerson ?? null,
      usage: {
        people: tree.peopleCount,
        peopleLimit: limits.people,
        storageBytes: tree.storageBytes,
        storageLimit: limits.storageBytes,
      },
    };
  }

  async create(userId: string, body: { name: string; description?: string }, req: any) {
    await this.assertNameFree(userId, body.name);
    const tree = await TreeModel.create({
      name: body.name,
      description: body.description ?? '',
      owner: userId,
      createdBy: userId,
    });
    const membership = await MembershipModel.create({ tree: tree._id, user: userId, role: TREE_ROLES.OWNER });
    await UserModel.updateOne({ _id: userId }, { $set: { lastTreeId: tree._id } });
    await this.activity.log(req, {
      tree: tree._id,
      action: 'tree.created',
      entityType: 'tree',
      entityId: tree._id,
      description: `Created the tree "${tree.name}"`,
    });
    return { data: this.summary(tree.toObject(), membership.toObject()), msg: messages.tree.created };
  }

  async listMine(userId: string, deleted: boolean) {
    if (deleted) {
      const trees = await TreeModel.find({ owner: userId, isDeleted: true }).sort('-deletedAt').lean();
      const data = trees
        .filter((t) => canRestore(t.deletedAt))
        .map((t) => ({ _id: t._id, name: t.name, deletedAt: t.deletedAt, daysLeft: daysLeftToRestore(t.deletedAt) }));
      return { data, msg: messages.tree.list };
    }
    const memberships = await MembershipModel.find({ user: userId, isDeleted: false })
      .populate({ path: 'tree', match: { isDeleted: false } })
      .lean();
    const data = memberships
      .filter((m: any) => m.tree)
      .map((m: any) => this.summary(m.tree, m))
      .sort((a, b) => a.name.localeCompare(b.name));
    return { data, msg: messages.tree.list };
  }

  async getCurrent(treeId: string, req: any) {
    const tree = await TreeModel.findOne({ _id: treeId, isDeleted: false }).lean();
    const membership = await MembershipModel.findById(req.headers.membership_id).lean();
    await UserModel.updateOne({ _id: req.headers.user_id }, { $set: { lastTreeId: treeId } });
    return { data: this.summary(tree, membership), msg: messages.tree.details };
  }

  async updateCurrent(treeId: string, body: { name?: string; description?: string }, req: any) {
    const before = await TreeModel.findOne({ _id: treeId, isDeleted: false }).lean();
    if (body.name !== undefined) await this.assertNameFree(String(before.owner), body.name, treeId);
    const update: Record<string, any> = { updatedBy: req.headers.user_id };
    if (body.name !== undefined) {
      update.name = body.name;
      update.nameLower = body.name.toLowerCase();
    }
    if (body.description !== undefined) update.description = body.description;
    const after = await TreeModel.findByIdAndUpdate(treeId, { $set: update }, { new: true }).lean();
    const changes = diffChanges(before, after, ['name', 'description']);
    if (changes.length) {
      await this.activity.log(req, {
        action: 'tree.updated',
        entityType: 'tree',
        entityId: treeId,
        description: 'Updated tree details',
        changes,
      });
    }
    const membership = await MembershipModel.findById(req.headers.membership_id).lean();
    return { data: this.summary(after, membership), msg: messages.tree.updated };
  }

  /** Sets the tree's home person (Owner) or my personal home person (any member). */
  async setHomePerson(treeId: string, personId: string | null, scope: 'tree' | 'me', req: any) {
    if (personId) {
      // Person collection arrives in Phase 1; checked through the model registry so this stays decoupled.
      const PersonModel = TreeModel.db.models.persons;
      const exists = PersonModel ? await PersonModel.exists({ _id: personId, tree: treeId, isDeleted: false }) : null;
      if (!exists) sendBadRequest(messages.tree.person_not_in_tree);
    }
    if (scope === 'tree') {
      await TreeModel.updateOne({ _id: treeId }, { $set: { homePerson: personId || null } });
    } else {
      await MembershipModel.updateOne({ _id: req.headers.membership_id }, { $set: { homePerson: personId || null } });
    }
    return { data: { personId: personId || null }, msg: messages.tree.home_person_saved };
  }

  async deleteCurrent(treeId: string, confirmName: string, req: any) {
    const tree = await TreeModel.findOne({ _id: treeId, isDeleted: false }).lean();
    if (confirmName.trim() !== tree.name) sendBadRequest(messages.tree.name_mismatch);
    await TreeModel.updateOne({ _id: treeId }, { $set: { isDeleted: true, deletedAt: new Date(), updatedBy: req.headers.user_id } });
    await this.activity.log(req, {
      action: 'tree.deleted',
      entityType: 'tree',
      entityId: treeId,
      description: `Deleted the tree "${tree.name}"`,
    });
    return { data: { _id: treeId }, msg: messages.tree.deleted };
  }

  async restore(userId: string, treeId: string, req: any) {
    if (!isValidObjectId(treeId)) sendBadRequest(messages.common.invalid_id);
    const tree = await TreeModel.findOne({ _id: treeId, owner: userId, isDeleted: true }).lean();
    if (!tree) sendNotFound(messages.common.not_found);
    if (!canRestore(tree.deletedAt)) sendBadRequest(messages.tree.restore_expired);
    await this.assertNameFree(userId, tree.name, treeId);
    await TreeModel.updateOne({ _id: treeId }, { $set: { isDeleted: false, deletedAt: null, updatedBy: userId } });
    await this.activity.log(req, {
      tree: treeId,
      action: 'tree.restored',
      entityType: 'tree',
      entityId: treeId,
      description: `Restored the tree "${tree.name}"`,
    });
    return { data: { _id: treeId }, msg: messages.tree.restored };
  }

  async transfer(treeId: string, body: { membershipId: string; confirmName: string }, req: any) {
    const tree = await TreeModel.findOne({ _id: treeId, isDeleted: false }).lean();
    if (body.confirmName.trim() !== tree.name) sendBadRequest(messages.tree.name_mismatch);
    const target = await MembershipModel.findOne({ _id: body.membershipId, tree: treeId, isDeleted: false }).lean();
    if (!target || target.role !== TREE_ROLES.EDITOR) sendBadRequest(messages.tree.transfer_target_invalid);
    await MembershipModel.updateOne({ _id: target._id }, { $set: { role: TREE_ROLES.OWNER } });
    await MembershipModel.updateOne({ _id: req.headers.membership_id }, { $set: { role: TREE_ROLES.EDITOR } });
    await TreeModel.updateOne({ _id: treeId }, { $set: { owner: target.user } });
    await this.activity.log(req, {
      action: 'tree.ownership_transferred',
      entityType: 'membership',
      entityId: target._id,
      description: 'Transferred ownership',
      changes: [{ field: 'owner', from: req.headers.user_id, to: String(target.user) }],
    });
    return { data: { owner: target.user }, msg: messages.tree.transferred };
  }

  async leave(req: any) {
    if (req.headers.tree_role === TREE_ROLES.OWNER) sendBadRequest(messages.tree.owner_cannot_leave);
    await MembershipModel.updateOne(
      { _id: req.headers.membership_id },
      { $set: { isDeleted: true, deletedAt: new Date() } },
    );
    await this.activity.log(req, {
      action: 'member.left',
      entityType: 'membership',
      entityId: req.headers.membership_id,
      description: 'Left the tree',
    });
    return { data: {}, msg: messages.tree.left };
  }

  async listMembers(treeId: string) {
    const members = await MembershipModel.find({ tree: treeId, isDeleted: false })
      .populate('user', 'name email phone')
      .sort('joinedAt')
      .lean();
    const data = members.map((m: any) => ({
      _id: m._id,
      role: m.role,
      person: m.person ?? null,
      joinedAt: m.joinedAt,
      lastActiveAt: m.lastActiveAt ?? null,
      user: m.user ? { _id: m.user._id, name: m.user.name } : null,
    }));
    return { data, msg: messages.members.list };
  }

  async changeRole(treeId: string, membershipId: string, role: string, req: any) {
    if (!isValidObjectId(membershipId)) sendBadRequest(messages.common.invalid_id);
    const member = await MembershipModel.findOne({ _id: membershipId, tree: treeId, isDeleted: false }).lean();
    if (!member) sendNotFound(messages.common.not_found);
    if (member.role === TREE_ROLES.OWNER) sendForbidden(messages.members.cannot_change_owner);
    await MembershipModel.updateOne({ _id: membershipId }, { $set: { role } });
    await this.activity.log(req, {
      action: 'member.role_changed',
      entityType: 'membership',
      entityId: membershipId,
      description: 'Changed a member role',
      changes: [{ field: 'role', from: member.role, to: role }],
    });
    return { data: { _id: membershipId, role }, msg: messages.members.role_updated };
  }

  async removeMember(treeId: string, membershipId: string, req: any) {
    if (!isValidObjectId(membershipId)) sendBadRequest(messages.common.invalid_id);
    const member = await MembershipModel.findOne({ _id: membershipId, tree: treeId, isDeleted: false }).lean();
    if (!member) sendNotFound(messages.common.not_found);
    if (member.role === TREE_ROLES.OWNER) sendForbidden(messages.members.cannot_change_owner);
    await MembershipModel.updateOne({ _id: membershipId }, { $set: { isDeleted: true, deletedAt: new Date() } });
    await this.activity.log(req, {
      action: 'member.removed',
      entityType: 'membership',
      entityId: membershipId,
      description: 'Removed a member',
    });
    return { data: { _id: membershipId }, msg: messages.members.removed };
  }
}
