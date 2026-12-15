import mongoose, { Schema } from 'mongoose';

export const PASSWORD_RESET_STATUS = { PENDING: 'pending', DONE: 'done', DISMISSED: 'dismissed' } as const;

/**
 * "I forgot my password": a super admin sets a temporary password and shares it.
 * Only made for an existing family account; the person never learns whether one existed.
 */
const passwordResetRequestSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'users', required: true },
    email: { type: String, lowercase: true, trim: true, required: true },
    status: { type: String, enum: Object.values(PASSWORD_RESET_STATUS), default: PASSWORD_RESET_STATUS.PENDING },
    handledBy: { type: Schema.Types.ObjectId, ref: 'users' },
    handledAt: { type: Date },
  },
  { timestamps: true },
);

// At most one open request per account.
passwordResetRequestSchema.index({ user: 1 }, { unique: true, partialFilterExpression: { status: PASSWORD_RESET_STATUS.PENDING } });
passwordResetRequestSchema.index({ status: 1, createdAt: -1 });

export interface IPasswordResetRequest {
  _id: mongoose.Types.ObjectId;
  user: mongoose.Types.ObjectId;
  email: string;
  status: string;
  handledBy?: mongoose.Types.ObjectId;
  handledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PasswordResetRequestModel = mongoose.model<IPasswordResetRequest>('passwordResetRequests', passwordResetRequestSchema);
export default PasswordResetRequestModel;
