import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../../utils/apiCalls";
import { TreesUrls } from "./TreesUrls";
import { ICreateTree } from "./TreesInterface";

type State = any;
type Dispatch = ThunkDispatch<State, undefined, Action>;

export const createTree = (body: ICreateTree) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(TreesUrls.trees, body);
    return response;
  } catch (err) {
    throw err;
  }
};

export const updateCurrentTree = (body: Partial<ICreateTree>) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.put(TreesUrls.current, body);
    return response;
  } catch (err) {
    throw err;
  }
};

export const deleteCurrentTree = (confirmName: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.delete(TreesUrls.current, { data: { confirmName } });
    return response;
  } catch (err) {
    throw err;
  }
};

export const listDeletedTrees = () => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(TreesUrls.deletedTrees);
    return response;
  } catch (err) {
    throw err;
  }
};

export const restoreTree = (treeId: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(TreesUrls.restore(treeId));
    return response;
  } catch (err) {
    throw err;
  }
};

export const leaveCurrentTree = () => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(TreesUrls.leave);
    return response;
  } catch (err) {
    throw err;
  }
};

/** My own starting person in this tree (the tree opens centred on them). */
export const setMyHomePerson = (personId: string | null) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.put(TreesUrls.myHomePerson, { personId });
    return response;
  } catch (err) {
    throw err;
  }
};
