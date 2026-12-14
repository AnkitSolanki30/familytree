export interface ITreeUsage {
  people: number;
  peopleLimit: number | null;
  storageBytes: number;
  storageLimit: number | null;
}

export interface ITree {
  _id: string;
  name: string;
  description: string;
  role: "OWNER" | "EDITOR" | "CONTRIBUTOR" | "VIEWER";
  permissions: string[];
  plan: string;
  homePerson: string | null;
  myPerson: string | null;
  usage: ITreeUsage;
}

export interface ICreateTree {
  name: string;
  description?: string;
}

export interface IDeletedTree {
  _id: string;
  name: string;
  deletedAt: string;
  daysLeft: number;
}
