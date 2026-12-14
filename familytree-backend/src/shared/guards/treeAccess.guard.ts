import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { permissionsForRole, TreeRole } from '../../fixtures/permissions';
import MembershipModel from '../../modules/trees/model/membership.model';
import TreeModel from '../../modules/trees/model/tree.model';
import { isValidObjectId } from '../utils/common';
import messages from '../utils/messages';
import { sendBadRequest, sendForbidden } from '../utils/response';

const ACTIVE_WRITE_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Runs after UserAuthGuard on every tree-scoped controller.
 * Reads the selected tree from "X-Tree-Id", checks the user's active membership of a
 * tree that is not deleted, and puts on req.headers:
 *   tree, tree_role, permissions (string[]), member_person, membership_id
 */
@Injectable()
export class TreeAccessGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const treeId = req.headers['x-tree-id'];
    if (!isValidObjectId(treeId)) sendBadRequest(messages.common.tree_required);

    const [tree, membership] = await Promise.all([
      TreeModel.findOne({ _id: treeId, isDeleted: false }).select('_id').lean(),
      MembershipModel.findOne({ tree: treeId, user: req.headers.user_id, isDeleted: false }).lean(),
    ]);
    if (!tree || !membership) sendForbidden(messages.common.tree_no_access);

    req.headers.tree = String(treeId);
    req.headers.tree_role = membership.role;
    req.headers.permissions = permissionsForRole(membership.role as TreeRole);
    req.headers.member_person = membership.person ? String(membership.person) : null;
    req.headers.membership_id = String(membership._id);

    const last = membership.lastActiveAt ? new Date(membership.lastActiveAt).getTime() : 0;
    if (Date.now() - last > ACTIVE_WRITE_INTERVAL_MS) {
      MembershipModel.updateOne({ _id: membership._id }, { $set: { lastActiveAt: new Date() } }).catch(() => undefined);
    }
    return true;
  }
}
