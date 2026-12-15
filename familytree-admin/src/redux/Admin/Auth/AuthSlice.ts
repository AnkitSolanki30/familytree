import { IAdmin } from "./AuthInterface";

export interface AuthState {
  admin: IAdmin | null;
}

const SET_ADMIN = "auth/setAdmin";
const RESET = "auth/reset";

export const setAdmin = (admin: IAdmin | null) => ({ type: SET_ADMIN, payload: admin });
export const resetAuth = () => ({ type: RESET });

export default function authReducer(state: AuthState = { admin: null }, action: any): AuthState {
  switch (action.type) {
    case SET_ADMIN:
      return { ...state, admin: action.payload };
    case RESET:
      return { admin: null };
    default:
      return state;
  }
}
