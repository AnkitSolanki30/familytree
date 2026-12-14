import mongoose, { Schema } from 'mongoose';
import { TREE_ROLES } from '../../../fixtures/permissions';

const membershipSchema = new Schema(
  {
    tree: { type: Schema.Types.ObjectId, ref: 'trees', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'users', required: true },
    role: { type: String, enum: Object.values(TREE_ROLES), required: true },
    person: { type: Schema.Types.ObjectId, ref: 'persons' },
    homePerson: { type: Schema.Types.ObjectId, ref: 'persons' },
    joinedAt: { type: Date, default: Date.now },
    lastActiveAt: { type: Date },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);

// One active membership per user per tree.
membershipSchema.index({ tree: 1, user: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });
membershipSchema.index({ user: 1, isDeleted: 1 });
membershipSchema.index({ tree: 1, role: 1, isDeleted: 1 });

export interface IMembership {
  _id: mongoose.Types.ObjectId;
  tree: mongoose.Types.ObjectId;
  user: mongoose.Types.ObjectId;
  role: string;
  person?: mongoose.Types.ObjectId;
  homePerson?: mongoose.Types.ObjectId;
  joinedAt: Date;
  lastActiveAt?: Date;
  isDeleted: boolean;
}

const MembershipModel = mongoose.model<IMembership>('memberships', membershipSchema);
export default MembershipModel;
