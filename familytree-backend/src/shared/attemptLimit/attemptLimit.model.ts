import mongoose, { Schema } from 'mongoose';

/** Recent sign-in style attempts from one device (network address). See AttemptLimitGuard. */
const attemptLimitSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    hits: { type: [Date], default: [] },
    blockedUntil: { type: Date, default: null },
  },
  { timestamps: true },
);

// Records clean themselves up a day after the last attempt.
attemptLimitSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

export interface IAttemptLimit {
  _id: mongoose.Types.ObjectId;
  key: string;
  hits: Date[];
  blockedUntil: Date | null;
}

const AttemptLimitModel = mongoose.model<IAttemptLimit>('attemptLimits', attemptLimitSchema);
export default AttemptLimitModel;
