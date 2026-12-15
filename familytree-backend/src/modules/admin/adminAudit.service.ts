import { Injectable } from '@nestjs/common';
import config from '../../config/config';
import { buildMeta, isValidObjectId, readPageQuery } from '../../shared/utils/common';
import messages from '../../shared/utils/messages';
import { sendBadRequest } from '../../shared/utils/response';
import { startOfIndiaDay } from './admin.helpers';
import AdminAuditLogModel from './model/adminAuditLog.model';

export const ADMIN_ACTION = {
  SIGNED_IN: 'admin.signed_in',
  REQUEST_APPROVED: 'access_request.approved',
  REQUEST_REJECTED: 'access_request.rejected',
  USER_SIGNED_OUT: 'user.signed_out_everywhere',
  USER_TEMP_PASSWORD: 'user.temp_password_issued',
  USER_BLOCKED: 'user.blocked',
  USER_UNBLOCKED: 'user.unblocked',
  PASSWORD_RESET_DISMISSED: 'password_reset.dismissed',
  ADMIN_ADDED: 'admin.added',
  ADMIN_ROLE_CHANGED: 'admin.role_changed',
  ADMIN_REMOVED: 'admin.removed',
} as const;

export interface AuditInput {
  actor: { _id: any; email?: string };
  action: string;
  targetType?: string;
  targetId?: any;
  details?: Record<string, any>;
  ip?: string;
}

/**
 * Records admin actions. Unlike the tree activity log, a failed write is NOT swallowed:
 * an admin action without its audit row must not count as done.
 */
@Injectable()
export class AdminAuditService {
  async record(input: AuditInput): Promise<void> {
    await AdminAuditLogModel.create({
      actor: input.actor._id,
      actorEmail: input.actor.email,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      details: input.details ?? {},
      ip: input.ip,
    });
  }

  /** Newest first, filtered by action, admin and India-time days. Also lists every admin who acted (for the filter). */
  async list(query: Record<string, any>) {
    const { page, limit, skip } = readPageQuery(query, {
      size: config.pagination.size,
      maxSize: config.pagination.maxSize,
      sortBy: '-createdAt',
    });
    const filter: Record<string, any> = {};
    if (query.action) filter.action = query.action;
    if (query.actor) {
      if (!isValidObjectId(query.actor)) sendBadRequest(messages.common.invalid_id);
      filter.actor = query.actor;
    }
    const from = query.from ? startOfIndiaDay(query.from) : undefined;
    const to = query.to ? startOfIndiaDay(query.to) : undefined;
    if (from === null || to === null) sendBadRequest('Choose a valid date.');
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = from;
      // "To" includes that whole day.
      if (to) filter.createdAt.$lt = new Date(to.getTime() + 24 * 60 * 60 * 1000);
    }
    const [data, total, actors] = await Promise.all([
      AdminAuditLogModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('actor', 'name email').lean(),
      AdminAuditLogModel.countDocuments(filter),
      AdminAuditLogModel.aggregate([
        { $group: { _id: '$actor', email: { $last: '$actorEmail' } } },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
        { $project: { _id: 1, email: 1, name: { $first: '$user.name' } } },
        { $sort: { name: 1 } },
      ]),
    ]);
    return { data, meta: { ...buildMeta(page, limit, total), actors }, msg: messages.admin.audit };
  }
}
