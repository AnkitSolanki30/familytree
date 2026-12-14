import mongoose, { Schema } from 'mongoose';
import { PartialDate } from '../../../shared/utils/partialDate';
import { partialDateSchema } from './partialDate.schema';

export const GENDERS = ['male', 'female', 'other', 'unknown'] as const;
export type Gender = (typeof GENDERS)[number];

const personSchema = new Schema(
  {
    tree: { type: Schema.Types.ObjectId, ref: 'trees', required: true },
    firstName: { type: String, required: true, trim: true },
    middleName: { type: String, default: '' },
    lastName: { type: String, default: '' },
    regionalName: { type: String, default: '' },
    nickname: { type: String, default: '' },
    gender: { type: String, enum: GENDERS, required: true },
    isLiving: { type: Boolean, default: true },
    birth: {
      date: { type: partialDateSchema, default: null },
      place: { type: String, default: '' },
    },
    death: {
      date: { type: partialDateSchema, default: null },
      place: { type: String, default: '' },
      finalRestPlace: { type: String, default: '' },
    },
    gotra: { type: String, default: '' },
    kuldevi: { type: String, default: '' },
    nativePlace: { type: String, default: '' },
    community: { type: String, default: '' },
    religion: { type: String, default: '' },
    occupation: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    notes: { type: String, default: '' },
    photo: { type: Schema.Types.Mixed },
    isPlaceholder: { type: Boolean, default: false },
    /** A friend of the family rather than a relative. */
    isFamilyFriend: { type: Boolean, default: false },
    /** "I don't remember the name": saved as "Unknown" and highlighted until the real name is added. */
    nameUnknown: { type: Boolean, default: false },
    searchText: { type: String, default: '' },
    birthSort: { type: Number, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'users' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'users' },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
    deleteBatch: { type: String },
  },
  { timestamps: true },
);

personSchema.index({ tree: 1, isDeleted: 1, birthSort: 1 });
personSchema.index({ tree: 1, isDeleted: 1, searchText: 1 });
personSchema.index({ tree: 1, deleteBatch: 1 });

export interface IPerson {
  _id: mongoose.Types.ObjectId;
  tree: mongoose.Types.ObjectId;
  firstName: string;
  middleName: string;
  lastName: string;
  regionalName: string;
  nickname: string;
  gender: Gender;
  isLiving: boolean;
  birth: { date: PartialDate | null; place: string };
  death: { date: PartialDate | null; place: string; finalRestPlace: string };
  gotra: string;
  kuldevi: string;
  nativePlace: string;
  community: string;
  religion: string;
  occupation: string;
  phone: string;
  email: string;
  notes: string;
  isPlaceholder: boolean;
  isFamilyFriend: boolean;
  nameUnknown: boolean;
  searchText: string;
  birthSort: number | null;
  createdBy?: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  isDeleted: boolean;
  deletedAt?: Date;
  deleteBatch?: string;
  createdAt: Date;
  updatedAt: Date;
}

const PersonModel = mongoose.model<IPerson>('persons', personSchema);
export default PersonModel;
