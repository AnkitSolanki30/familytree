import mongoose, { Schema } from 'mongoose';

const otpSchema = new Schema(
  {
    phone: { type: String, required: true, unique: true },
    codeHash: { type: String },
    expiresAt: { type: Date },
    attempts: { type: Number, default: 0 },
    lockedUntil: { type: Date },
    sentAt: { type: [Date], default: [] },
  },
  { timestamps: true },
);

// Records clean themselves up a day after the last change.
otpSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

export interface IOtp {
  _id: mongoose.Types.ObjectId;
  phone: string;
  codeHash?: string;
  expiresAt?: Date;
  attempts: number;
  lockedUntil?: Date;
  sentAt: Date[];
}

const OtpModel = mongoose.model<IOtp>('otps', otpSchema);
export default OtpModel;
