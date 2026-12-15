import mongoose, { Schema } from 'mongoose';

export const AUTH_TOKEN_TYPE = { VERIFY_EMAIL: 'verifyEmail', RESET_PASSWORD: 'resetPassword' } as const;

const authTokenSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'users', required: true, index: true },
    type: { type: String, enum: Object.values(AUTH_TOKEN_TYPE), required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date },
  },
  { timestamps: true },
);

authTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

export interface IAuthToken {
  _id: mongoose.Types.ObjectId;
  user: mongoose.Types.ObjectId;
  type: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date;
}

const AuthTokenModel = mongoose.model<IAuthToken>('authtokens', authTokenSchema);
export default AuthTokenModel;
