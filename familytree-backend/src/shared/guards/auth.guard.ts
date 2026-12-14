import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import config from '../../config/config';
import UserModel, { USER_STATUS } from '../../modules/user/model/user.model';
import messages from '../utils/messages';
import { sendForbidden, sendUnauthorized } from '../utils/response';

/**
 * Verifies the JWT sent as the raw "Authorization" header (no "Bearer" needed) or the
 * "Authorization" cookie, loads the user and puts on req.headers:
 *   user_id, user_details
 * Rejects blocked/deleted users and tokens issued before the last password change.
 */
@Injectable()
export class UserAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const raw: string = req.headers.authorization || req.cookies?.Authorization;
    if (!raw || typeof raw !== 'string') sendUnauthorized(messages.common.unauthorised);
    const token = raw.replace(/^Bearer\s+/i, '').trim();
    let payload: any;
    try {
      payload = await this.jwtService.verifyAsync(token, { secret: config.jwtSecret });
    } catch {
      sendUnauthorized(messages.common.session_expired);
    }
    const user: any = await UserModel.findById(payload?.sub).lean();
    if (!user || user.status === USER_STATUS.DELETED) sendUnauthorized(messages.common.session_expired);
    if (user.status === USER_STATUS.BLOCKED) sendForbidden(messages.common.account_blocked);
    if (user.passwordChangedAt && payload.iat * 1000 < new Date(user.passwordChangedAt).getTime() - 1000) {
      sendUnauthorized(messages.common.session_expired);
    }
    req.headers.user_id = String(user._id);
    req.headers.user_details = user;
    return true;
  }
}
