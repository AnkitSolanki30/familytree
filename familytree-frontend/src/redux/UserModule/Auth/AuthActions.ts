import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../../utils/apiCalls";
import { AuthUrls } from "./AuthUrls";
import { IAccessRequest, IChangePassword, ILogin, IRequestOtp, IResetPassword, IVerifyOtp } from "./AuthInterface";

type State = any;
type Dispatch = ThunkDispatch<State, undefined, Action>;

export const requestOtp = (body: IRequestOtp) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(AuthUrls.requestOtp, body);
    return response;
  } catch (err) {
    throw err;
  }
};

export const verifyOtp = (body: IVerifyOtp) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(AuthUrls.verifyOtp, body);
    return response;
  } catch (err) {
    throw err;
  }
};

export const requestAccess = (body: IAccessRequest) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(AuthUrls.accessRequest, body);
    return response;
  } catch (err) {
    throw err;
  }
};

export const changePassword = (body: IChangePassword) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(AuthUrls.changePassword, body);
    return response;
  } catch (err) {
    throw err;
  }
};

export const verifyEmail = (token: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(AuthUrls.verifyEmail(token), { silent: true } as any);
    return response;
  } catch (err) {
    throw err;
  }
};

export const resendVerification = (email: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(AuthUrls.resendVerification, { email });
    return response;
  } catch (err) {
    throw err;
  }
};

export const loginUser = (body: ILogin) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(AuthUrls.login, body);
    return response;
  } catch (err) {
    throw err;
  }
};

/** Forgot password: asks a super admin to set a temporary password. */
export const requestPasswordHelp = (email: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(AuthUrls.passwordHelp, { email });
    return response;
  } catch (err) {
    throw err;
  }
};

/** Emailed reset link. Not used by the app for now; kept for later. */
export const forgotPassword = (email: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(AuthUrls.forgotPassword, { email });
    return response;
  } catch (err) {
    throw err;
  }
};

export const resetPassword = (body: IResetPassword) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(AuthUrls.resetPassword, body);
    return response;
  } catch (err) {
    throw err;
  }
};

export const googleLogin = (idToken: string, keepSignedIn: boolean) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(AuthUrls.google, { idToken, keepSignedIn });
    return response;
  } catch (err) {
    throw err;
  }
};
