import { combineReducers } from "redux";
import authReducer from "./Admin/Auth/AuthSlice";

const appReducer = combineReducers({ auth: authReducer });

export type RootState = ReturnType<typeof appReducer>;
export default appReducer;
