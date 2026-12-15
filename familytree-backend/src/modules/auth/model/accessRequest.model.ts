import mongoose, { Schema } from 'mongoose';

export const ACCESS_REQUEST_STATUS = { PENDING: 'pending', APPROVED: 'approved', REJECTED: 'rejected' } as const;

/** A sign-up request. No account exists until an admin approves it. */
const accessRequestSchema = new Schema(
  {
    name: { type: String, trim: true, required: true },
    email: { type: String, lowercase: true, trim: true, required: true },
    phone: { type: String, required: true },
    status: { type: String, enum: Object.values(ACCESS_REQUEST_STATUS), default: ACCESS_REQUEST_STATUS.PENDING },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'users' },
    reviewedAt: { type: Date },
    rejectReason: { type: String, trim: true },
    user: { type: Schema.Types.ObjectId, ref: 'users' },
  },
  { timestamps: true },
);

// At most one open request per email or phone.
accessRequestSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { status: ACCESS_REQUEST_STATUS.PENDING } });
accessRequestSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { status: ACCESS_REQUEST_STATUS.PENDING } });
accessRequestSchema.index({ status: 1, createdAt: -1 });

export interface IAccessRequest {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  phone: string;
  status: string;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  rejectReason?: string;
  user?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const AccessRequestModel = mongoose.model<IAccessRequest>('accessRequests', accessRequestSchema);
export default AccessRequestModel;
