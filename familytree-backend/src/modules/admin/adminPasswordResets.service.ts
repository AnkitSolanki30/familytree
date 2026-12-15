import { Injectable } from '@nestjs/common';
import config from '../../config/config';
import { buildMeta, isValidObjectId, readPageQuery, searchRegex } from '../../shared/utils/common';
import messages from '../../shared/utils/messages';
import { sendBadRequest, sendConflict, sendNotFound } from '../../shared/utils/response';
import PasswordResetRequestModel, { PASSWORD_RESET_STATUS } from '../auth/model/passwordResetRequest.model';
import UserModel, { USER_STATUS } from '../user/model/user.model';
import { ADMIN_ACTION, AdminAuditService } from './adminAudit.service';
import { AdminUsersService } from './adminUsers.service';

interface Actor {
  _id: any;
  email?: string;
}

/** "Forgot password" requests: a super admin sets a temporary password (or dismisses the request). */
@Injectable()
export class AdminPasswordResetsService {
  constructor(
    private readonly users: AdminUsersService,
    private readonly audit: AdminAuditService,
  ) {}

  async list(query: Record<string, any>) {
    const { page, limit, skip, search } = readPageQuery(query, {
      size: config.pagination.size,
      maxSize: config.pagination.maxSize,
      sortBy: '-createdAt',
    });
    const status = query.status || PASSWORD_RESET_STATUS.PENDING;
    const filter: Record<string, any> = { status };
    if (search.trim()) {
      const rx = searchRegex(search);
      const matching = await UserModel.find({ $or: [{ name: rx }, { email: rx }, { phone: rx }] }).select('_id').limit(500).lean();
      filter.$or = [{ email: rx }, { user: { $in: matching.map((u) => u._id) } }];
    }
    const sort = status === PASSWORD_RESET_STATUS.PENDING ? { createdAt: -1 } : { handledAt: -1 };
    const [data, total, counts] = await Promise.all([
      PasswordResetRequestModel.find(filter)
        .sort(sort as any)
        .skip(skip)
        .limit(limit)
        .populate('user', 'name email phone status')
        .populate('handledBy', 'name email')
        .lean(),
      PasswordResetRequestModel.countDocuments(filter),
      PasswordResetRequestModel.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);
    const summary = { pending: 0, done: 0, dismissed: 0 };
    for (const row of counts) summary[row._id] = row.count;
    return { data, meta: { ...buildMeta(page, limit, total), summary }, msg: messages.admin.password_resets };
  }

  /** Claims a waiting request so two admins never handle it twice. */
  private async claim(id: string, status: string, actor: Actor) {
    if (!isValidObjectId(id)) sendBadRequest(messages.common.invalid_id);
    const request = await PasswordResetRequestModel.findOneAndUpdate(
      { _id: id, status: PASSWORD_RESET_STATUS.PENDING },
      { $set: { status, handledBy: actor._id, handledAt: new Date() } },
      { new: true },
    ).lean();
    if (!request) {
      if (await PasswordResetRequestModel.exists({ _id: id })) sendConflict(messages.admin.reset_handled);
      sendNotFound(messages.admin.reset_not_found);
    }
    return request;
  }

  private async reopen(id: any) {
    await PasswordResetRequestModel.updateOne(
      { _id: id },
      { $set: { status: PASSWORD_RESET_STATUS.PENDING }, $unset: { handledBy: 1, handledAt: 1 } },
    );
  }

  async setTempPassword(id: string, actor: Actor, ip?: string) {
    const request = await this.claim(id, PASSWORD_RESET_STATUS.DONE, actor);
    const user: any = await UserModel.findById(request.user).select('status').lean();
    if (!user || user.status === USER_STATUS.BLOCKED || user.status === USER_STATUS.DELETED) {
      // Nothing to do for this account any more: close the request instead of leaving it waiting.
      await PasswordResetRequestModel.updateOne({ _id: request._id }, { $set: { status: PASSWORD_RESET_STATUS.DISMISSED } });
      sendConflict(messages.admin.reset_not_possible);
    }
    try {
      return await this.users.issueTempPassword(String(request.user), actor, ip, { passwordResetId: String(request._id) });
    } catch (error) {
      // Not done (for example the audit row failed): put it back in the queue.
      await this.reopen(request._id);
      throw error;
    }
  }

  async dismiss(id: string, actor: Actor, ip?: string) {
    const request = await this.claim(id, PASSWORD_RESET_STATUS.DISMISSED, actor);
    try {
      await this.audit.record({
        actor,
        action: ADMIN_ACTION.PASSWORD_RESET_DISMISSED,
        targetType: 'passwordReset',
        targetId: request._id,
        details: { email: request.email, userId: String(request.user) },
        ip,
      });
    } catch (error) {
      await this.reopen(request._id);
      throw error;
    }
    return { data: request, msg: messages.admin.reset_dismissed };
  }
}
