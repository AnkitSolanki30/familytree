import { combineReducers } from "redux";
import commonSlice from "./CommonAPI/commonSlice";

// Register every feature slice here (same name as its folder in redux/UserModule).
const rootReducer = combineReducers({
  common: commonSlice,
});

export type RootState = ReturnType<typeof rootReducer>;
export default rootReducer;
