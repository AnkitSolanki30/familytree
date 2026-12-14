import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../utils/apiCalls";
import { clearSelectedTree, getSelectedTree, setSelectedTree } from "../../utils/session";
import { CommonUrls } from "./CommonUrls";
import { setCurrentTree, setTrees, setUserProfile } from "./commonSlice";

type State = any;
type Dispatch = ThunkDispatch<State, undefined, Action>;

/** GET /health – service and database status */
export const getHealth = () => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(CommonUrls.health, { silent: true } as any);
    return response;
  } catch (err) {
    throw err;
  }
};

/**
 * Loads the signed-in user and their trees, then picks the tree to show:
 * `preferTreeId` → the remembered tree → last used → first. Returns { hasTree }.
 */
export const loadSession = (preferTreeId?: string) => async (dispatch: Dispatch) => {
  try {
    const me = await instance.get(CommonUrls.me);
    const user = me.data.data.user;
    const trees: any[] = me.data.data.trees || [];
    dispatch(setUserProfile(user));
    dispatch(setTrees(trees));
    const has = (id?: string | null) => !!id && trees.some((t) => t._id === id);
    const treeId = [preferTreeId, getSelectedTree(), user.lastTreeId, trees[0]?._id].find(has);
    if (!treeId) {
      clearSelectedTree();
      dispatch(setCurrentTree(null));
      return { hasTree: false, user };
    }
    setSelectedTree(treeId);
    const current = await instance.get(CommonUrls.currentTree);
    dispatch(setCurrentTree({ tree: current.data.data, permissions: current.data.data.permissions }));
    return { hasTree: true, user };
  } catch (err) {
    throw err;
  }
};
