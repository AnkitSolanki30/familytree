import { CanActivate, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import messages from '../../shared/utils/messages';
import { sendForbidden } from '../../shared/utils/response';
import { ADMIN_ROLE, USER_TYPE } from '../user/model/user.model';

export const ADMIN_ROLES_KEY = 'adminRoles';

/** Limits a route to some admin roles. Without it, any admin role may call the route. */
export const AdminRoles = (...roles: string[]) => SetMetadata(ADMIN_ROLES_KEY, roles);

export const isAdmin = (user: any) =>
  user?.userType === USER_TYPE.ADMIN && (Object.values(ADMIN_ROLE) as string[]).includes(user?.adminRole);

/** Runs after UserAuthGuard: the signed-in user must be an admin (with the right role). */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const user = req.headers.user_details;
    if (!isAdmin(user)) sendForbidden(messages.admin.forbidden);
    const roles = this.reflector.getAllAndOverride<string[]>(ADMIN_ROLES_KEY, [context.getHandler(), context.getClass()]);
    if (roles?.length && !roles.includes(user.adminRole)) sendForbidden(messages.admin.forbidden);
    return true;
  }
}
