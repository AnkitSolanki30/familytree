import { useDispatch } from "react-redux";
import { ThunkDispatch } from "redux-thunk";
import { Action } from "redux";
import { RootState } from "./rootReducer";

export const useAppDispatch = () => useDispatch<ThunkDispatch<RootState, undefined, Action>>();
