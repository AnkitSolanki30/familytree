import { Schema } from 'mongoose';
import { DATE_ACCURACY } from '../../../shared/utils/partialDate';

/** Embedded PartialDate (see shared/utils/partialDate.ts). */
export const partialDateSchema = new Schema(
  {
    year: Number,
    month: Number,
    day: Number,
    accuracy: { type: String, enum: DATE_ACCURACY, default: 'exact' },
    toYear: Number,
    toMonth: Number,
    toDay: Number,
  },
  { _id: false },
);
