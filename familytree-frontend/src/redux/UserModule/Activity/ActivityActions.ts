import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../../utils/apiCalls";
import { ActivityUrls } from "./ActivityUrls";

type State = any;
type Dispatch = ThunkDispatch<State, undefined, Action>;

export const listActivity = (params: { entityType?: string; entityId?: string; page?: number; limit?: number }) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(ActivityUrls.activity, { params });
    return response;
  } catch (err) {
    throw err;
  }
};
