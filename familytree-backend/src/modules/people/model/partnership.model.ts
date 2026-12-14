import mongoose, { Schema } from 'mongoose';
import { PartialDate } from '../../../shared/utils/partialDate';
import { partialDateSchema } from './partialDate.schema';

export const PARTNERSHIP_STATUS = ['married', 'partner', 'engaged', 'divorced', 'separated', 'widowed'] as const;

const partnershipSchema = new Schema(
  {
    tree: { type: Schema.Types.ObjectId, ref: 'trees', required: true },
    /** Always two ids, sorted, so a pair has one key. */
    partners: { type: [{ type: Schema.Types.ObjectId, ref: 'persons' }], required: true },
    status: { type: String, enum: PARTNERSHIP_STATUS, default: 'married' },
    start: {
      date: { type: partialDateSchema, default: null },
      place: { type: String, default: '' },
    },
    end: {
      date: { type: partialDateSchema, default: null },
    },
    order: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'users' },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
    deleteBatch: { type: String },
  },
  { timestamps: true },
);

partnershipSchema.index({ tree: 1, isDeleted: 1 });
partnershipSchema.index({ tree: 1, partners: 1, isDeleted: 1 });

export interface IPartnership {
  _id: mongoose.Types.ObjectId;
  tree: mongoose.Types.ObjectId;
  partners: mongoose.Types.ObjectId[];
  status: string;
  start: { date: PartialDate | null; place: string };
  end: { date: PartialDate | null };
  order: number;
  isDeleted: boolean;
  deleteBatch?: string;
}

const PartnershipModel = mongoose.model<IPartnership>('partnerships', partnershipSchema);
export default PartnershipModel;
