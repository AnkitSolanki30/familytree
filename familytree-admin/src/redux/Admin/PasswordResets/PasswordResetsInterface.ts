export type ResetStatus = "pending" | "done" | "dismissed";

export interface IPasswordReset {
  _id: string;
  email: string;
  status: ResetStatus;
  createdAt: string;
  handledAt?: string;
  handledBy?: { _id: string; name: string; email: string };
  user?: { _id: string; name: string; email: string; phone?: string; status: string } | null;
}

export interface IResetListQuery {
  status: ResetStatus;
  search?: string;
  page?: number;
  limit?: number;
}

export interface IResetSummary {
  pending: number;
  done: number;
  dismissed: number;
}
