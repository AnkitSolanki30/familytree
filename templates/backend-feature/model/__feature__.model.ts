import mongoose, { Schema } from 'mongoose';

const __feature__Schema = new Schema(
  {
    tree: { type: Schema.Types.ObjectId, ref: 'trees', required: true, index: true },
    name: { type: String, trim: true },
    description: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: 'users' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'users' },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);

__feature__Schema.index({ tree: 1, isDeleted: 1, createdAt: -1 });

export interface I__Feature__ {
  _id: mongoose.Types.ObjectId;
  tree: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  createdBy?: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  isDeleted: boolean;
  deletedAt?: Date;
}

const __Feature__Model = mongoose.model<I__Feature__>('__collection__', __feature__Schema);
export default __Feature__Model;
