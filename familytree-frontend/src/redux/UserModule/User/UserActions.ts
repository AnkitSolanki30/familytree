import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../../utils/apiCalls";
import { setUserProfile } from "../../CommonAPI/commonSlice";
import { UserUrls } from "./UserUrls";

type State = any;
type Dispatch = ThunkDispatch<State, undefined, Action>;

export interface IUpdateMe {
  name?: string;
  language?: string;
  timeZone?: string;
  dateFormat?: string;
}

export const updateMe = (body: IUpdateMe) => async (dispatch: Dispatch) => {
  try {
    const response = await instance.put(UserUrls.me, body);
    if (response?.status === 200) dispatch(setUserProfile(response.data.data));
    return response;
  } catch (err) {
    throw err;
  }
};

export const saveOnboarding =
  (body: { step?: number; treeId?: string; completed?: boolean }) => async (dispatch: Dispatch) => {
    try {
      const response = await instance.put(UserUrls.onboarding, body);
      if (response?.status === 200) dispatch(setUserProfile(response.data.data));
      return response;
    } catch (err) {
      throw err;
    }
  };

export const deleteMyAccount = () => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.delete(UserUrls.me, { data: { confirm: "DELETE" } });
    return response;
  } catch (err) {
    throw err;
  }
};
