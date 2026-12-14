import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../../utils/apiCalls";
import { DashboardUrls } from "./DashboardUrls";

type State = any;
type Dispatch = ThunkDispatch<State, undefined, Action>;

export const getDashboard = () => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(DashboardUrls.dashboard);
    return response;
  } catch (err) {
    throw err;
  }
};
