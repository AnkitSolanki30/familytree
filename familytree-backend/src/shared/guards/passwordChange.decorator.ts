import { SetMetadata } from '@nestjs/common';

export const ALLOW_DURING_PASSWORD_CHANGE = 'allowDuringPasswordChange';

/**
 * Marks a route a signed-in user may call while they still have to replace a temporary password
 * (for example "who am I" and "change my password"). Every other private route answers 403.
 */
export const AllowDuringPasswordChange = () => SetMetadata(ALLOW_DURING_PASSWORD_CHANGE, true);
