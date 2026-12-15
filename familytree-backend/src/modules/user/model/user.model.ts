import mongoose, { Schema } from 'mongoose';

export const USER_STATUS = { ACTIVE: 'active', BLOCKED: 'blocked', PENDING_DELETION: 'pendingDeletion', DELETED: 'deleted' } as const;
export const USER_TYPE = { USER: 'USER', ADMIN: 'ADMIN' } as const;
/** Roles inside the admin app (only for userType ADMIN). */
export const ADMIN_ROLE = { SUPER_ADMIN: 'super_admin', SUPPORT: 'support' } as const;
export const LANGUAGES = ['en', 'hi'];
export const DATE_FORMATS = ['DD MMM YYYY', 'DD-MM-YYYY', 'MMM D, YYYY'];

const userSchema = new Schema(
  {
    name: { type: String, trim: true, required: true },
    phone: { type: String },
    email: { type: String, lowercase: true, trim: true },
    emailVerified: { type: Boolean, default: false },
    passwordHash: { type: String, select: false },
    googleId: { type: String },
    authProviders: { type: [String], default: [] },
    language: { type: String, enum: LANGUAGES, default: 'en' },
    timeZone: { type: String, default: 'Asia/Kolkata' },
    dateFormat: { type: String, enum: DATE_FORMATS, default: 'DD MMM YYYY' },
    onboarding: {
      step: { type: Number, default: 0 },
      treeId: { type: Schema.Types.ObjectId, ref: 'trees' },
      completed: { type: Boolean, default: false },
    },
    lastTreeId: { type: Schema.Types.ObjectId, ref: 'trees' },
    passwordChangedAt: { type: Date },
    failedLogins: { type: Number, default: 0 },
    loginLockedUntil: { type: Date },
    status: { type: String, enum: Object.values(USER_STATUS), default: USER_STATUS.ACTIVE },
    deletionRequestedAt: { type: Date },
    lastLoginAt: { type: Date },
    userType: { type: String, enum: Object.values(USER_TYPE), default: USER_TYPE.USER },
    adminRole: { type: String, enum: [...Object.values(ADMIN_ROLE), null], default: null },
    // Set when an admin creates the account with a temporary password: the user must choose their own first.
    mustChangePassword: { type: Boolean, default: false },
    tempPasswordExpiresAt: { type: Date },
    // "Sign out everywhere": tokens issued before this moment are refused.
    sessionsValidAfter: { type: Date },
    consents: [{ document: String, version: String, acceptedAt: Date, _id: false }],
  },
  { timestamps: true },
);

userSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: 'string' } } });
userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } });
userSchema.index({ googleId: 1 }, { unique: true, partialFilterExpression: { googleId: { $type: 'string' } } });
userSchema.index({ status: 1, deletionRequestedAt: 1 });

export interface IUser {
  _id: mongoose.Types.ObjectId;
  name: string;
  phone?: string;
  email?: string;
  emailVerified: boolean;
  passwordHash?: string;
  googleId?: string;
  authProviders: string[];
  language: string;
  timeZone: string;
  dateFormat: string;
  onboarding: { step: number; treeId?: mongoose.Types.ObjectId; completed: boolean };
  lastTreeId?: mongoose.Types.ObjectId;
  passwordChangedAt?: Date;
  failedLogins: number;
  loginLockedUntil?: Date;
  status: string;
  deletionRequestedAt?: Date;
  lastLoginAt?: Date;
  userType: string;
  adminRole?: string | null;
  mustChangePassword?: boolean;
  tempPasswordExpiresAt?: Date;
  sessionsValidAfter?: Date;
  createdAt: Date;
}

const UserModel = mongoose.model<IUser>('users', userSchema);
export default UserModel;
