import mongoose, { Schema } from 'mongoose';
import { PartialDate } from '../../../shared/utils/partialDate';
import { partialDateSchema } from './partialDate.schema';

export const LIFE_EVENT_TYPES = ['education', 'job', 'migration', 'award', 'religious', 'custom'] as const;

const lifeEventSchema = new Schema(
  {
    tree: { type: Schema.Types.ObjectId, ref: 'trees', required: true },
    people: [{ type: Schema.Types.ObjectId, ref: 'persons' }],
    type: { type: String, enum: LIFE_EVENT_TYPES, required: true },
    title: { type: String, default: '' },
    date: { type: partialDateSchema, default: null },
    place: { type: String, default: '' },
    description: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'users' },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
    deleteBatch: { type: String },
  },
  { timestamps: true },
);

lifeEventSchema.index({ tree: 1, people: 1, isDeleted: 1 });

export interface ILifeEvent {
  _id: mongoose.Types.ObjectId;
  tree: mongoose.Types.ObjectId;
  people: mongoose.Types.ObjectId[];
  type: string;
  title: string;
  date: PartialDate | null;
  place: string;
  description: string;
  isDeleted: boolean;
  deleteBatch?: string;
}

const LifeEventModel = mongoose.model<ILifeEvent>('lifeevents', lifeEventSchema);
export default LifeEventModel;
