import mongoose, { Schema } from 'mongoose';

/** "Friend of" link between two people (a family friend and the relative they know). */
const friendshipSchema = new Schema(
  {
    tree: { type: Schema.Types.ObjectId, ref: 'trees', required: true },
    /** Always two ids, sorted, so a pair has one key. */
    people: { type: [{ type: Schema.Types.ObjectId, ref: 'persons' }], required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'users' },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
    deleteBatch: { type: String },
  },
  { timestamps: true },
);

friendshipSchema.index({ tree: 1, isDeleted: 1 });
friendshipSchema.index({ tree: 1, people: 1, isDeleted: 1 });

export interface IFriendship {
  _id: mongoose.Types.ObjectId;
  tree: mongoose.Types.ObjectId;
  people: mongoose.Types.ObjectId[];
  isDeleted: boolean;
  deleteBatch?: string;
}

const FriendshipModel = mongoose.model<IFriendship>('friendships', friendshipSchema);
export default FriendshipModel;
