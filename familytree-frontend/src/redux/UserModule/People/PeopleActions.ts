import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../../utils/apiCalls";
import { CommonUrls } from "../../CommonAPI/CommonUrls";
import { setCurrentTree } from "../../CommonAPI/commonSlice";
import { PeopleUrls } from "./PeopleUrls";
import { ILifeEventBody, IPeopleQuery, IPersonBody } from "./PeopleInterface";

type State = any;
type Dispatch = ThunkDispatch<State, undefined, Action>;

/** Re-reads the current tree so people counts and my linked person stay correct. */
export const refreshCurrentTree = () => async (dispatch: Dispatch) => {
  try {
    const current = await instance.get(CommonUrls.currentTree, { silent: true } as any);
    dispatch(setCurrentTree({ tree: current.data.data, permissions: current.data.data.permissions }));
    return current;
  } catch (err) {
    throw err;
  }
};

export const createPerson = (body: IPersonBody) => async (dispatch: Dispatch) => {
  try {
    const response = await instance.post(PeopleUrls.people, body);
    if (response?.status === 201) await dispatch(refreshCurrentTree()).catch(() => undefined);
    return response;
  } catch (err) {
    throw err;
  }
};

export const getPerson = (id: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(PeopleUrls.person(id));
    return response;
  } catch (err) {
    throw err;
  }
};

export const updatePerson = (id: string, body: IPersonBody) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.put(PeopleUrls.person(id), body);
    return response;
  } catch (err) {
    throw err;
  }
};

export const deletePerson = (id: string) => async (dispatch: Dispatch) => {
  try {
    const response = await instance.delete(PeopleUrls.person(id));
    if (response?.status === 200) await dispatch(refreshCurrentTree()).catch(() => undefined);
    return response;
  } catch (err) {
    throw err;
  }
};

export const listPeople = (query: IPeopleQuery) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(PeopleUrls.people, { params: query });
    return response;
  } catch (err) {
    throw err;
  }
};

export const searchPeople = (q: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(PeopleUrls.search, { params: { q }, silent: true } as any);
    return response;
  } catch (err) {
    throw err;
  }
};

export const personOptions = (q: string, exclude?: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(PeopleUrls.options, { params: { q, exclude }, silent: true } as any);
    return response;
  } catch (err) {
    throw err;
  }
};

export const peopleSuggestions = () => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(PeopleUrls.suggestions, { silent: true } as any);
    return response;
  } catch (err) {
    throw err;
  }
};

export const listBin = () => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(PeopleUrls.bin);
    return response;
  } catch (err) {
    throw err;
  }
};

export const restorePerson = (id: string) => async (dispatch: Dispatch) => {
  try {
    const response = await instance.post(PeopleUrls.restore(id));
    if (response?.status === 200) await dispatch(refreshCurrentTree()).catch(() => undefined);
    return response;
  } catch (err) {
    throw err;
  }
};

export const getRelation = (id: string, to: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.get(PeopleUrls.relation(id), { params: { to } });
    return response;
  } catch (err) {
    throw err;
  }
};

export const addLifeEvent = (personId: string, body: ILifeEventBody) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(PeopleUrls.events(personId), body);
    return response;
  } catch (err) {
    throw err;
  }
};

export const updateLifeEvent = (id: string, body: ILifeEventBody) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.put(PeopleUrls.lifeEvent(id), body);
    return response;
  } catch (err) {
    throw err;
  }
};

export const deleteLifeEvent = (id: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.delete(PeopleUrls.lifeEvent(id));
    return response;
  } catch (err) {
    throw err;
  }
};

export const reorderChildren = (id: string, childIds: string[]) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.put(PeopleUrls.childrenOrder(id), { childIds });
    return response;
  } catch (err) {
    throw err;
  }
};
