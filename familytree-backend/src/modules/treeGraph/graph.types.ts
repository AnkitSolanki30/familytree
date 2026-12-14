import { PartialDate } from '../../shared/utils/partialDate';

export interface GPerson {
  _id: string;
  firstName: string;
  middleName?: string;
  lastName?: string;
  nickname?: string;
  gender: 'male' | 'female' | 'other' | 'unknown';
  isLiving: boolean;
  isPlaceholder?: boolean;
  /** A friend of the family, not a relative. Never drawn in the tree unless they also have family links. */
  isFamilyFriend?: boolean;
  nameUnknown?: boolean;
  birth?: { date?: PartialDate | null; place?: string };
  death?: { date?: PartialDate | null; place?: string };
  updatedAt?: Date | string;
}

export interface GLink {
  _id?: string;
  parent: string;
  child: string;
  type: string;
  /** Saved position among this parent's children. */
  order?: number;
}

export interface GPartnership {
  _id?: string;
  partners: [string, string] | string[];
  status: string;
  start?: { date?: PartialDate | null; place?: string };
  order?: number;
}

export interface GFriendship {
  _id?: string;
  people: [string, string] | string[];
}

export interface Graph {
  persons: GPerson[];
  parentChild: GLink[];
  partnerships: GPartnership[];
  friendships?: GFriendship[];
}

export interface GraphIndex {
  persons: Map<string, GPerson>;
  parents: Map<string, string[]>;
  children: Map<string, string[]>;
  partners: Map<string, string[]>;
  partnership: Map<string, GPartnership>; // key "a|b" (sorted)
  friends: Map<string, string[]>;
}
