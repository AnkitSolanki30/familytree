import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import mongoose from 'mongoose';
import { TREE_ROLES } from '../../fixtures/permissions';
import UserModel, { USER_STATUS } from '../user/model/user.model';
import MembershipModel from './model/membership.model';
import TreeModel from './model/tree.model';
import { pickNextOwner, RESTORE_WINDOW_MS } from './trees.helpers';

/** Daily clean-up of deleted trees and accounts whose 30-day grace period has passed. */
@Injectable()
export class TreesCleanupService {
  private readonly logger = new Logger('TreesCleanup');

  /** Every model whose schema has a `tree` field (people, links, media, logs…). */
  private treeScopedModels() {
    return Object.values(mongoose.models).filter((m) => m.modelName !== 'trees' && m.schema.path('tree'));
  }

  async purgeTree(treeId: any): Promise<void> {
    for (const model of this.treeScopedModels()) {
      await model.deleteMany({ tree: treeId });
    }
    await TreeModel.deleteOne({ _id: treeId });
  }

  async purgeDeletedTrees(now = Date.now()): Promise<number> {
    const cutoff = new Date(now - RESTORE_WINDOW_MS);
    const trees = await TreeModel.find({ isDeleted: true, deletedAt: { $lt: cutoff } }).select('_id').lean();
    for (const tree of trees) await this.purgeTree(tree._id);
    return trees.length;
  }

  async processAccountDeletions(now = Date.now()): Promise<number> {
    const cutoff = new Date(now - RESTORE_WINDOW_MS);
    const users = await UserModel.find({
      status: USER_STATUS.PENDING_DELETION,
      deletionRequestedAt: { $lt: cutoff },
    }).lean();
    for (const user of users) {
      const owned = await MembershipModel.find({ user: user._id, role: TREE_ROLES.OWNER, isDeleted: false }).lean();
      for (const ownership of owned) {
        const others = await MembershipModel.find({ tree: ownership.tree, isDeleted: false, user: { $ne: user._id } }).lean();
        const next = pickNextOwner(others);
        if (next) {
          await MembershipModel.updateOne({ _id: next._id }, { $set: { role: TREE_ROLES.OWNER } });
          await TreeModel.updateOne({ _id: ownership.tree }, { $set: { owner: next.user } });
        } else {
          await TreeModel.updateOne({ _id: ownership.tree, isDeleted: false }, { $set: { isDeleted: true, deletedAt: new Date(now) } });
        }
      }
      // The person who represented this user keeps their place in the tree, without contact details.
      const linked = await MembershipModel.find({ user: user._id, person: { $ne: null } }).select('person').lean();
      const PersonModel = mongoose.models.persons;
      if (PersonModel && linked.length) {
        await PersonModel.updateMany({ _id: { $in: linked.map((m) => m.person) } }, { $set: { phone: '', email: '' } });
      }
      await MembershipModel.updateMany({ user: user._id, isDeleted: false }, { $set: { isDeleted: true, deletedAt: new Date(now) } });
      await UserModel.updateOne(
        { _id: user._id },
        {
          $set: { name: 'Deleted user', status: USER_STATUS.DELETED, authProviders: [] },
          $unset: { phone: 1, email: 1, googleId: 1, passwordHash: 1 },
        },
      );
    }
    return users.length;
  }

  @Cron('0 30 21 * * *') // 03:00 IST daily
  async runDaily() {
    try {
      const accounts = await this.processAccountDeletions();
      const trees = await this.purgeDeletedTrees();
      this.logger.log(`Clean-up done: ${accounts} accounts, ${trees} trees`);
    } catch (error) {
      this.logger.error(`Clean-up failed: ${(error as Error).message}`);
    }
  }
}
