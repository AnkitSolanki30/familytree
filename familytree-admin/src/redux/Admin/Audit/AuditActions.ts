import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../../utils/apiCalls";
import { AuditUrls } from "./AuditUrls";
import { cleanParams } from "../../../utils/helpers";

type Dispatch = ThunkDispatch<any, undefined, Action>;

export const listAudit = (query: { action?: string; actor?: string; from?: string; to?: string; page?: number }) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(AuditUrls.list, { params: cleanParams(query) });
    return response;
  } catch (err) {
    throw err;
  }
};
