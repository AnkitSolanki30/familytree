import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../../utils/apiCalls";
import { UsersUrls } from "./UsersUrls";
import { cleanParams } from "../../../utils/helpers";

type Dispatch = ThunkDispatch<any, undefined, Action>;

export const listUsers = (query: { filter: string; search?: string; page?: number }) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(UsersUrls.list, { params: cleanParams(query) });
    return response;
  } catch (err) {
    throw err;
  }
};

export const getUser = (id: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(UsersUrls.details(id));
    return response;
  } catch (err) {
    throw err;
  }
};

export const signOutUser = (id: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(UsersUrls.signOut(id));
    return response;
  } catch (err) {
    throw err;
  }
};

export const issueTempPassword = (id: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(UsersUrls.tempPassword(id));
    return response;
  } catch (err) {
    throw err;
  }
};

export const blockUser = (id: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(UsersUrls.block(id));
    return response;
  } catch (err) {
    throw err;
  }
};

export const unblockUser = (id: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(UsersUrls.unblock(id));
    return response;
  } catch (err) {
    throw err;
  }
};
