import mongoose, { Schema } from 'mongoose';

export const TREE_PLANS = { FREE: 'free', PREMIUM: 'premium' } as const;
export const TREE_VISIBILITY = { FAMILY: 'family', LINK: 'link' } as const;

const treeSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    nameLower: { type: String },
    description: { type: String, default: '' },
    cover: { type: Schema.Types.Mixed },
    homePerson: { type: Schema.Types.ObjectId, ref: 'persons' },
    owner: { type: Schema.Types.ObjectId, ref: 'users', required: true, index: true },
    plan: { type: String, enum: Object.values(TREE_PLANS), default: TREE_PLANS.FREE },
    visibility: { type: String, enum: Object.values(TREE_VISIBILITY), default: TREE_VISIBILITY.FAMILY },
    peopleCount: { type: Number, default: 0 },
    storageBytes: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'users' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'users' },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);

treeSchema.pre('save', function (next) {
  this.nameLower = (this.name || '').toLowerCase();
  next();
});
treeSchema.index({ owner: 1, nameLower: 1, isDeleted: 1 });
treeSchema.index({ isDeleted: 1, deletedAt: 1 });

export interface ITree {
  _id: mongoose.Types.ObjectId;
  name: string;
  nameLower: string;
  description: string;
  homePerson?: mongoose.Types.ObjectId;
  owner: mongoose.Types.ObjectId;
  plan: string;
  visibility: string;
  peopleCount: number;
  storageBytes: number;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
}

const TreeModel = mongoose.model<ITree>('trees', treeSchema);
export default TreeModel;
