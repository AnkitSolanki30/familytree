import { Action } from "redux";
import { ThunkDispatch } from "redux-thunk";
import { instance } from "../../../utils/apiCalls";
import { IPartialDate } from "../People/PeopleInterface";
import { RelationshipsUrls } from "./RelationshipsUrls";

type State = any;
type Dispatch = ThunkDispatch<State, undefined, Action>;

export interface IPartnershipBody {
  personAId?: string;
  personBId?: string;
  status?: string;
  start?: { date?: IPartialDate | null; place?: string };
  end?: { date?: IPartialDate | null };
  order?: number;
}

export const linkParentChild = (body: { parentId: string; childId: string; type?: string; otherParentId?: string | null }) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(RelationshipsUrls.parentChild, body);
    return response;
  } catch (err) {
    throw err;
  }
};

export const updateParentChild = (id: string, body: { type?: string; order?: number }) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.put(RelationshipsUrls.parentChildOne(id), body);
    return response;
  } catch (err) {
    throw err;
  }
};

export const unlinkParentChild = (id: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.delete(RelationshipsUrls.parentChildOne(id));
    return response;
  } catch (err) {
    throw err;
  }
};

export const linkPartners = (body: IPartnershipBody) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(RelationshipsUrls.partnerships, body);
    return response;
  } catch (err) {
    throw err;
  }
};

export const updatePartnership = (id: string, body: IPartnershipBody) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.put(RelationshipsUrls.partnership(id), body);
    return response;
  } catch (err) {
    throw err;
  }
};

export const unlinkPartners = (id: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.delete(RelationshipsUrls.partnership(id));
    return response;
  } catch (err) {
    throw err;
  }
};

export const linkFriends = (body: { personAId: string; personBId: string }) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.post(RelationshipsUrls.friends, body);
    return response;
  } catch (err) {
    throw err;
  }
};

export const unlinkFriends = (id: string) => async (_dispatch: Dispatch) => {
  try {
    const response = await instance.delete(RelationshipsUrls.friendship(id));
    return response;
  } catch (err) {
    throw err;
  }
};
