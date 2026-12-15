import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../../utils/apiCalls";
import { AdminsUrls } from "./AdminsUrls";

type Dispatch = ThunkDispatch<any, undefined, Action>;

export const listAdmins = () => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(AdminsUrls.list);
    return response;
  } catch (err) {
    throw err;
  }
};

export const addAdmin = (body: { email: string; name?: string; role: string }) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(AdminsUrls.add, body);
    return response;
  } catch (err) {
    throw err;
  }
};

export const changeAdminRole = (id: string, role: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.put(AdminsUrls.role(id), { role });
    return response;
  } catch (err) {
    throw err;
  }
};

export const removeAdmin = (id: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.delete(AdminsUrls.remove(id));
    return response;
  } catch (err) {
    throw err;
  }
};
