import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../../utils/apiCalls";
import { AuthUrls } from "./AuthUrls";
import { ILogin } from "./AuthInterface";
import { setAdmin } from "./AuthSlice";

type Dispatch = ThunkDispatch<any, undefined, Action>;

export const loginAdmin = (body: ILogin) => async (dispatch: Dispatch) => {
  try {
    const response = await instance.post(AuthUrls.login, body);
    dispatch(setAdmin(response.data.data.user));
    return response;
  } catch (err) {
    throw err;
  }
};

export const getMe = () => async (dispatch: Dispatch) => {
  try {
    const response = await instance.get(AuthUrls.me, { silent: true } as any);
    dispatch(setAdmin(response.data.data));
    return response;
  } catch (err) {
    throw err;
  }
};

export const changePassword =
  (body: { currentPassword: string; newPassword: string; confirmPassword: string; keepSignedIn?: boolean }) =>
  async (_dispatch: Dispatch) => {
    try {
      const response = await instance.post(AuthUrls.changePassword, body);
      return response;
    } catch (err) {
      throw err;
    }
  };
