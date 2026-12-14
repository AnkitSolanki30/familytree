import { CanActivate, ExecutionContext } from '@nestjs/common';
import messages from '../utils/messages';
import { sendForbidden } from '../utils/response';

/**
 * Route-level permission check. Use after UserAuthGuard + TreeAccessGuard:
 *   @UseGuards(new HasAccessGuard('people.create'))
 * Permission strings come from fixtures/permissions.ts.
 */
export class HasAccessGuard implements CanActivate {
  constructor(private readonly permission: string) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const permissions: string[] = req.headers.permissions || [];
    if (!permissions.includes(this.permission)) sendForbidden(messages.common.no_access);
    return true;
  }
}
