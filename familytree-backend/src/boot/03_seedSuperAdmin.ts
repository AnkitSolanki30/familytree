import * as bcrypt from 'bcryptjs';
import config from '../config/config';
import UserModel, { ADMIN_ROLE, USER_TYPE } from '../modules/user/model/user.model';
import { checkPassword } from '../modules/user/user.helpers';

/**
 * Makes sure the first super admin exists (SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD).
 * - No account with that email: creates it with that password.
 * - An account exists: makes it a super admin and leaves its password alone.
 * The password setting is only read for a new account, so changing it later does nothing.
 */
export default async function seedSuperAdmin(): Promise<void> {
  const { email, password, name } = config.superAdmin;
  if (!email) {
    const anyAdmin = await UserModel.exists({ userType: USER_TYPE.ADMIN, adminRole: ADMIN_ROLE.SUPER_ADMIN });
    if (!anyAdmin && config.env !== 'test') {
      // eslint-disable-next-line no-console
      console.warn('[boot] No super admin yet. Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD to create one.');
    }
    return;
  }
  const existing: any = await UserModel.findOne({ email }).lean();
  if (existing) {
    if (existing.userType !== USER_TYPE.ADMIN || existing.adminRole !== ADMIN_ROLE.SUPER_ADMIN) {
      await UserModel.updateOne(
        { _id: existing._id },
        { $set: { userType: USER_TYPE.ADMIN, adminRole: ADMIN_ROLE.SUPER_ADMIN } },
      );
      // eslint-disable-next-line no-console
      console.log(`[boot] ${email} is now a super admin.`);
    }
    return;
  }
  if (checkPassword(password)) {
    throw new Error(
      'SUPER_ADMIN_PASSWORD must be at least 8 characters with a letter and a number, and not a common password.',
    );
  }
  await UserModel.create({
    name,
    email,
    emailVerified: true,
    passwordHash: await bcrypt.hash(password, config.saltRounds),
    userType: USER_TYPE.ADMIN,
    adminRole: ADMIN_ROLE.SUPER_ADMIN,
    authProviders: ['email'],
  });
  // eslint-disable-next-line no-console
  console.log(`[boot] Created the super admin ${email}.`);
}
