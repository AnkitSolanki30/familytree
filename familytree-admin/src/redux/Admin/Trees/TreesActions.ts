import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../../utils/apiCalls";
import { TreesUrls } from "./TreesUrls";
import { cleanParams } from "../../../utils/helpers";

type Dispatch = ThunkDispatch<any, undefined, Action>;

export const listTrees = (query: { search?: string; page?: number }) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(TreesUrls.list, { params: cleanParams(query) });
    return response;
  } catch (err) {
    throw err;
  }
};

export const getTreeMembers = (id: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(TreesUrls.members(id));
    return response;
  } catch (err) {
    throw err;
  }
};
