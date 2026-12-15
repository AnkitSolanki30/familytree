import { Injectable } from '@nestjs/common';
import config from '../../config/config';
import { buildMeta, isValidObjectId, readPageQuery, searchRegex } from '../../shared/utils/common';
import messages from '../../shared/utils/messages';
import { sendBadRequest, sendNotFound } from '../../shared/utils/response';
import MembershipModel from '../trees/model/membership.model';
import TreeModel from '../trees/model/tree.model';
import { canRestore, daysLeftToRestore } from '../trees/trees.helpers';
import UserModel from '../user/model/user.model';

/** Trees for the admin console: size, owner and members. People and their details are never shown. */
@Injectable()
export class AdminTreesService {
  async list(query: Record<string, any>) {
    const { page, limit, skip, search } = readPageQuery(query, {
      size: config.pagination.size,
      maxSize: config.pagination.maxSize,
      sortBy: '-createdAt',
    });
    const filter: Record<string, any> = {};
    if (search.trim()) {
      const rx = searchRegex(search);
      const owners = await UserModel.find({ $or: [{ name: rx }, { email: rx }] }).select('_id').limit(500).lean();
      filter.$or = [{ name: rx }, { owner: { $in: owners.map((o) => o._id) } }];
    }
    const [trees, total] = await Promise.all([
      TreeModel.find(filter)
        .select('name owner peopleCount isDeleted deletedAt createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('owner', 'name email')
        .lean(),
      TreeModel.countDocuments(filter),
    ]);
    const counts = await MembershipModel.aggregate([
      { $match: { tree: { $in: trees.map((t) => t._id) }, isDeleted: false } },
      { $group: { _id: '$tree', count: { $sum: 1 } } },
    ]);
    const byTree = new Map(counts.map((c) => [String(c._id), c.count]));
    const data = trees.map((t: any) => ({
      _id: t._id,
      name: t.name,
      owner: t.owner ? { _id: t.owner._id, name: t.owner.name, email: t.owner.email ?? null } : null,
      peopleCount: t.peopleCount,
      membersCount: byTree.get(String(t._id)) ?? 0,
      createdAt: t.createdAt,
      isDeleted: !!t.isDeleted,
      deletedAt: t.deletedAt ?? null,
      restorableDaysLeft: t.isDeleted && canRestore(t.deletedAt) ? daysLeftToRestore(t.deletedAt) : null,
    }));
    return { data, meta: buildMeta(page, limit, total), msg: messages.admin.trees };
  }

  async members(id: string) {
    if (!isValidObjectId(id)) sendBadRequest(messages.common.invalid_id);
    const tree = await TreeModel.findById(id).select('name').lean();
    if (!tree) sendNotFound(messages.admin.tree_not_found);
    const memberships = await MembershipModel.find({ tree: id, isDeleted: false })
      .select('user role joinedAt')
      .populate('user', 'name email status')
      .sort({ joinedAt: 1 })
      .lean();
    const data = memberships
      .filter((m: any) => m.user)
      .map((m: any) => ({ _id: m._id, role: m.role, joinedAt: m.joinedAt, user: { _id: m.user._id, name: m.user.name, email: m.user.email ?? null, status: m.user.status } }));
    return { data: { tree: { _id: tree._id, name: tree.name }, members: data }, msg: messages.admin.members };
  }
}
