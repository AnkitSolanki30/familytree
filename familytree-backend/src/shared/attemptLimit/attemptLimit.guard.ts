import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import config from '../../config/config';
import messages from '../utils/messages';
import { sendTooManyRequests } from '../utils/response';
import AttemptLimitModel from './attemptLimit.model';
import { clientIp } from './clientIp';

/**
 * One shared counter per device for signing in, requesting login and asking for password help.
 * Every attempt counts, right or wrong. After config.attemptLimit.max attempts in the window, the
 * next one blocks the device on all of these routes for blockMs. Kept in MongoDB so a restart does
 * not reset it. The whole check is one atomic update, so parallel requests cannot slip past.
 */
@Injectable()
export class AttemptLimitGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { max, windowMs, blockMs } = config.attemptLimit;
    if (!max) return true;
    const req = context.switchToHttp().getRequest();
    const now = new Date();
    const windowStart = new Date(now.getTime() - windowMs);
    const blocked = { $gt: [{ $ifNull: ['$blockedUntil', new Date(0)] }, now] };

    const record = await AttemptLimitModel.findOneAndUpdate(
      { key: clientIp(req) },
      [
        // While blocked nothing changes, so waiting is the only way out (no extending, no resetting).
        {
          $set: {
            hits: {
              $cond: [
                blocked,
                '$hits',
                {
                  $concatArrays: [
                    { $filter: { input: { $ifNull: ['$hits', []] }, cond: { $gt: ['$$this', windowStart] } } },
                    [now],
                  ],
                },
              ],
            },
          },
        },
        // One attempt over the limit starts the block and empties the counter.
        {
          $set: {
            blockedUntil: {
              $cond: [{ $gt: [{ $size: '$hits' }, max] }, new Date(now.getTime() + blockMs), { $ifNull: ['$blockedUntil', null] }],
            },
            hits: { $cond: [{ $gt: [{ $size: '$hits' }, max] }, [], '$hits'] },
          },
        },
      ],
      { upsert: true, new: true },
    ).lean();

    if (record?.blockedUntil && new Date(record.blockedUntil).getTime() > now.getTime()) {
      const minutes = Math.max(1, Math.ceil((new Date(record.blockedUntil).getTime() - now.getTime()) / 60000));
      sendTooManyRequests(messages.auth.too_many_attempts(minutes));
    }
    return true;
  }
}
