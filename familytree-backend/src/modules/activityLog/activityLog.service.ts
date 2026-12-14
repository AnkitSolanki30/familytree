import { Injectable, Logger } from '@nestjs/common';
import config from '../../config/config';
import { buildMeta, isValidObjectId, readPageQuery } from '../../shared/utils/common';
import messages from '../../shared/utils/messages';
import ActivityLogModel, { IChange } from './model/activityLog.model';

export interface LogInput {
  action: string;
  entityType: string;
  entityId?: any;
  description?: string;
  changes?: IChange[];
  batchId?: string;
  tree?: any;
}

const FILTER_KEYS = ['entityType', 'entityId', 'actor', 'action'];

@Injectable()
export class ActivityLogService {
  private readonly logger = new Logger('ActivityLog');

  /** Records an action. Never throws: a logging failure must not fail the user's request. */
  async log(req: any, input: LogInput): Promise<void> {
    try {
      await ActivityLogModel.create({
        tree: input.tree ?? req?.headers?.tree,
        actor: req?.headers?.user_id,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        description: input.description,
        changes: input.changes ?? [],
        batchId: input.batchId,
      });
    } catch (error) {
      this.logger.error(`Could not record activity ${input.action}: ${(error as Error).message}`);
    }
  }

  async list(tree: string, rawQuery: Record<string, any>) {
    const { page, limit, skip } = readPageQuery(rawQuery, {
      size: config.pagination.size,
      maxSize: config.pagination.maxSize,
      sortBy: '-createdAt',
    });
    const filter: Record<string, any> = { tree };
    for (const key of FILTER_KEYS) {
      const value = rawQuery?.[key];
      if (typeof value !== 'string' || !value) continue;
      if ((key === 'entityId' || key === 'actor') && !isValidObjectId(value)) continue;
      filter[key] = value;
    }
    const data = await ActivityLogModel.find(filter)
      .sort('-createdAt')
      .skip(skip)
      .limit(limit)
      .populate('actor', 'name')
      .lean();
    let meta;
    if (page === 1) meta = buildMeta(page, limit, await ActivityLogModel.countDocuments(filter));
    return { data, meta, msg: messages.activity.list };
  }
}
