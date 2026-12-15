export type RequestStatus = "pending" | "approved" | "rejected";

export interface IAccessRequest {
  _id: string;
  name: string;
  email: string;
  phone: string;
  status: RequestStatus;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: { _id: string; name: string; email: string };
  rejectReason?: string;
}

export interface IListQuery {
  status: RequestStatus;
  search?: string;
  page?: number;
  limit?: number;
}

export interface IRequestSummary {
  pending: number;
  approved: number;
  rejected: number;
}
