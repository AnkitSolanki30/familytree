import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../../utils/apiCalls";
import { PasswordResetsUrls } from "./PasswordResetsUrls";
import { IResetListQuery } from "./PasswordResetsInterface";

type Dispatch = ThunkDispatch<any, undefined, Action>;

export const listPasswordResets = (query: IResetListQuery) => async (_dispatch: Dispatch) => {
  try {
    const params: Record<string, any> = { status: query.status, page: query.page ?? 1 };
    if (query.limit) params.limit = query.limit;
    if (query.search?.trim()) params.search = query.search.trim();
    const response = await instance.get(PasswordResetsUrls.list, { params });
    return response;
  } catch (err) {
    throw err;
  }
};

export const setResetTempPassword = (id: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(PasswordResetsUrls.setTempPassword(id));
    return response;
  } catch (err) {
    throw err;
  }
};

export const dismissPasswordReset = (id: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(PasswordResetsUrls.dismiss(id));
    return response;
  } catch (err) {
    throw err;
  }
};
