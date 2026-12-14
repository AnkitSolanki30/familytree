import mongoose, { Schema } from 'mongoose';

const changeSchema = new Schema(
  { field: { type: String }, from: { type: Schema.Types.Mixed }, to: { type: Schema.Types.Mixed } },
  { _id: false },
);

const activityLogSchema = new Schema(
  {
    tree: { type: Schema.Types.ObjectId, ref: 'trees', index: true },
    actor: { type: Schema.Types.ObjectId, ref: 'users' },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: Schema.Types.ObjectId },
    description: { type: String },
    changes: { type: [changeSchema], default: [] },
    batchId: { type: String },
    undoneBy: { type: Schema.Types.ObjectId, ref: 'users' },
    undoneAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

activityLogSchema.index({ tree: 1, createdAt: -1 });
activityLogSchema.index({ tree: 1, entityType: 1, entityId: 1, createdAt: -1 });

export interface IChange {
  field: string;
  from: any;
  to: any;
}

export interface IActivityLog {
  _id: mongoose.Types.ObjectId;
  tree?: mongoose.Types.ObjectId;
  actor?: mongoose.Types.ObjectId;
  action: string;
  entityType: string;
  entityId?: mongoose.Types.ObjectId;
  description?: string;
  changes: IChange[];
  batchId?: string;
  createdAt: Date;
}

const ActivityLogModel = mongoose.model<IActivityLog>('activitylogs', activityLogSchema);
export default ActivityLogModel;
