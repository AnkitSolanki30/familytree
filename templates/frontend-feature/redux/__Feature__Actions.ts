import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../../utils/apiCalls";
import { __Feature__Urls } from "./__Feature__Urls";
import { ICreate__Feature__, IList__Feature__Query } from "./__Feature__Interface";
import { set__Feature__Meta } from "./__Feature__Slice";

type State = any;

export const list__Feature__ =
  ({ page, limit, search = "" }: IList__Feature__Query) =>
  async (dispatch: ThunkDispatch<State, undefined, Action>) => {
    try {
      const response = await instance.get(
        `${__Feature__Urls.list}?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}`,
      );
      if (response?.data?.meta) dispatch(set__Feature__Meta(response.data.meta));
      return response;
    } catch (err) {
      throw err;
    }
  };

export const create__Feature__ =
  (body: ICreate__Feature__) => async (_dispatch: ThunkDispatch<State, undefined, Action>) => {
    try {
      const response = await instance.post(__Feature__Urls.list, body);
      return response;
    } catch (err) {
      throw err;
    }
  };

export const update__Feature__ =
  (id: string, body: Partial<ICreate__Feature__>) => async (_dispatch: ThunkDispatch<State, undefined, Action>) => {
    try {
      const response = await instance.put(__Feature__Urls.one(id), body);
      return response;
    } catch (err) {
      throw err;
    }
  };

export const delete__Feature__ = (id: string) => async (_dispatch: ThunkDispatch<State, undefined, Action>) => {
  try {
    const response = await instance.delete(__Feature__Urls.one(id));
    return response;
  } catch (err) {
    throw err;
  }
};
