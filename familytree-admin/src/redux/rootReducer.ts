import { combineReducers } from "redux";
import authReducer from "./Admin/Auth/AuthSlice";
import uiReducer from "./Admin/Ui/UiSlice";

const appReducer = combineReducers({ auth: authReducer, ui: uiReducer });

export type RootState = ReturnType<typeof appReducer>;
export default appReducer;
