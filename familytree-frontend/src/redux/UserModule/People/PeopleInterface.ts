export type Gender = "male" | "female" | "other" | "unknown";
export type Accuracy = "exact" | "about" | "before" | "after" | "between";
export type Relation = "father" | "mother" | "spouse" | "son" | "daughter" | "brother" | "sister" | "friend";

export interface IPartialDate {
  year?: number | null;
  month?: number | null;
  day?: number | null;
  accuracy?: Accuracy;
  toYear?: number | null;
  toMonth?: number | null;
  toDay?: number | null;
}

export interface IPersonBody {
  firstName?: string;
  middleName?: string;
  lastName?: string;
  regionalName?: string;
  nickname?: string;
  gender?: Gender;
  isLiving?: boolean;
  isFamilyFriend?: boolean;
  /** "I don't remember the name" (saved as "Unknown"). */
  nameUnknown?: boolean;
  birth?: { date?: IPartialDate | null; place?: string };
  death?: { date?: IPartialDate | null; place?: string; finalRestPlace?: string };
  gotra?: string;
  kuldevi?: string;
  nativePlace?: string;
  community?: string;
  religion?: string;
  occupation?: string;
  phone?: string;
  email?: string;
  notes?: string;
  isSelf?: boolean;
  relativeOf?: { personId: string; relation: Relation; otherParentId?: string | null; linkType?: string; status?: string };
}

export interface IWarning {
  code: string;
  message: string;
}

export interface IPersonCard {
  _id: string;
  name: string;
  initials: string;
  gender: Gender;
  years: string;
  isLiving: boolean;
  isPlaceholder?: boolean;
  relationToMe: string | null;
}

export interface IPeopleQuery {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  living?: string;
  gotra?: string;
  generation?: string;
  missing?: string;
  unconnected?: string;
  branch?: string;
  circle?: string;
}

export interface ILifeEventBody {
  type?: string;
  title?: string;
  date?: IPartialDate | null;
  place?: string;
  description?: string;
}
