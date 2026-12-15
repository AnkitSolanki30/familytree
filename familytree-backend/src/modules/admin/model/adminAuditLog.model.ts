import mongoose, { Schema } from 'mongoose';

/** One row per action taken in the admin console. Never holds passwords or other secrets. */
const adminAuditLogSchema = new Schema(
  {
    actor: { type: Schema.Types.ObjectId, ref: 'users', required: true },
    actorEmail: { type: String },
    action: { type: String, required: true },
    targetType: { type: String },
    targetId: { type: Schema.Types.ObjectId },
    details: { type: Schema.Types.Mixed, default: {} },
    ip: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

adminAuditLogSchema.index({ createdAt: -1 });
adminAuditLogSchema.index({ actor: 1, createdAt: -1 });
adminAuditLogSchema.index({ targetType: 1, targetId: 1 });

const AdminAuditLogModel = mongoose.model('adminAuditLogs', adminAuditLogSchema);
export default AdminAuditLogModel;
