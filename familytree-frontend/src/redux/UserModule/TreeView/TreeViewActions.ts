import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../../utils/apiCalls";
import { TreeViewUrls } from "./TreeViewUrls";

type State = any;
type Dispatch = ThunkDispatch<State, undefined, Action>;

export interface ITreeViewQuery {
  /** "immediate" = parents, the person, spouse(s) and children (Home "Your family"). */
  mode?: "family" | "pedigree" | "descendants" | "immediate";
  focus?: string;
  generations?: number;
}

export const getTreeView = (query: ITreeViewQuery) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(TreeViewUrls.treeView, { params: query });
    return response;
  } catch (err) {
    throw err;
  }
};
