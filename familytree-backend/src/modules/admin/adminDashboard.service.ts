import { Injectable } from '@nestjs/common';
import messages from '../../shared/utils/messages';
import AccessRequestModel, { ACCESS_REQUEST_STATUS } from '../auth/model/accessRequest.model';
import PasswordResetRequestModel, { PASSWORD_RESET_STATUS } from '../auth/model/passwordResetRequest.model';
import TreeModel from '../trees/model/tree.model';
import { RESTORE_WINDOW_MS } from '../trees/trees.helpers';
import UserModel, { USER_STATUS, USER_TYPE } from '../user/model/user.model';
import { dayKey, fillDays, INDIA_TIME_ZONE } from './admin.helpers';

const DAY_MS = 24 * 60 * 60 * 1000;
const SIGNUP_DAYS = 14;

/** Platform figures for the admin dashboard. Counts only; never tree contents. */
@Injectable()
export class AdminDashboardService {
  async summary(now = new Date()) {
    const familyUsers = { userType: USER_TYPE.USER, status: { $ne: USER_STATUS.DELETED } };
    const firstDay = new Date(now.getTime() - (SIGNUP_DAYS - 1) * DAY_MS);
    const since = new Date(`${dayKey(firstDay)}T00:00:00+05:30`);
    const [users, newUsers, activeUsers, trees, treesInBin, people, signupRows, pendingRequests, pendingPasswordResets, expiredTempPasswords, blockedUsers] =
      await Promise.all([
        UserModel.countDocuments(familyUsers),
        UserModel.countDocuments({ ...familyUsers, createdAt: { $gte: new Date(now.getTime() - 7 * DAY_MS) } }),
        UserModel.countDocuments({ ...familyUsers, lastLoginAt: { $gte: new Date(now.getTime() - 30 * DAY_MS) } }),
        TreeModel.countDocuments({ isDeleted: false }),
        TreeModel.countDocuments({ isDeleted: true, deletedAt: { $gte: new Date(now.getTime() - RESTORE_WINDOW_MS) } }),
        TreeModel.aggregate([{ $match: { isDeleted: false } }, { $group: { _id: null, total: { $sum: '$peopleCount' } } }]),
        UserModel.aggregate([
          { $match: { ...familyUsers, createdAt: { $gte: since } } },
          { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: INDIA_TIME_ZONE } }, count: { $sum: 1 } } },
        ]),
        AccessRequestModel.countDocuments({ status: ACCESS_REQUEST_STATUS.PENDING }),
        PasswordResetRequestModel.countDocuments({ status: PASSWORD_RESET_STATUS.PENDING }),
        UserModel.countDocuments({ mustChangePassword: true, tempPasswordExpiresAt: { $lt: now } }),
        UserModel.countDocuments({ status: USER_STATUS.BLOCKED }),
      ]);
    const counts = Object.fromEntries(signupRows.map((row) => [row._id, row.count]));
    return {
      data: {
        users,
        newUsers,
        activeUsers,
        trees,
        treesInBin,
        people: people[0]?.total ?? 0,
        signupsPerDay: fillDays(counts, SIGNUP_DAYS, now),
        attention: { pendingRequests, pendingPasswordResets, expiredTempPasswords, blockedUsers },
      },
      msg: messages.admin.dashboard,
    };
  }
}
