import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../../utils/apiCalls";
import { AccessRequestsUrls } from "./AccessRequestsUrls";
import { IListQuery } from "./AccessRequestsInterface";

type Dispatch = ThunkDispatch<any, undefined, Action>;

export const listAccessRequests = (query: IListQuery) => async (_dispatch: Dispatch) => {
  try {
    const params: Record<string, any> = { status: query.status, page: query.page ?? 1 };
    if (query.limit) params.limit = query.limit;
    if (query.search?.trim()) params.search = query.search.trim();
    const response = await instance.get(AccessRequestsUrls.list, { params });
    return response;
  } catch (err) {
    throw err;
  }
};

export const approveAccessRequest = (id: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(AccessRequestsUrls.approve(id));
    return response;
  } catch (err) {
    throw err;
  }
};

export const rejectAccessRequest = (id: string, reason?: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(AccessRequestsUrls.reject(id), reason?.trim() ? { reason: reason.trim() } : {});
    return response;
  } catch (err) {
    throw err;
  }
};
