import mongoose, { Schema } from 'mongoose';

/** Biological and Adopted in Phase 1; Step, Foster and Guardian arrive in Phase 3. */
export const PARENT_CHILD_TYPES = ['biological', 'adopted', 'step', 'foster', 'guardian'] as const;
export const PHASE1_LINK_TYPES = ['biological', 'adopted'] as const;

const parentChildSchema = new Schema(
  {
    tree: { type: Schema.Types.ObjectId, ref: 'trees', required: true },
    parent: { type: Schema.Types.ObjectId, ref: 'persons', required: true },
    child: { type: Schema.Types.ObjectId, ref: 'persons', required: true },
    type: { type: String, enum: PARENT_CHILD_TYPES, default: 'biological' },
    order: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'users' },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
    deleteBatch: { type: String },
  },
  { timestamps: true },
);

parentChildSchema.index({ tree: 1, isDeleted: 1 });
parentChildSchema.index({ tree: 1, child: 1, isDeleted: 1 });
parentChildSchema.index({ tree: 1, parent: 1, isDeleted: 1 });

export interface IParentChild {
  _id: mongoose.Types.ObjectId;
  tree: mongoose.Types.ObjectId;
  parent: mongoose.Types.ObjectId;
  child: mongoose.Types.ObjectId;
  type: string;
  order: number;
  isDeleted: boolean;
  deleteBatch?: string;
}

const ParentChildModel = mongoose.model<IParentChild>('parentchildren', parentChildSchema);
export default ParentChildModel;
