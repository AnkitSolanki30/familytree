import { Injectable } from '@nestjs/common';
import AdminAuditLogModel from './model/adminAuditLog.model';

export const ADMIN_ACTION = {
  SIGNED_IN: 'admin.signed_in',
  REQUEST_APPROVED: 'access_request.approved',
  REQUEST_REJECTED: 'access_request.rejected',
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
}
