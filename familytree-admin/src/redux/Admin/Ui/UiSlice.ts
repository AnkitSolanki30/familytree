export interface UiState {
  pendingRequests: number | null;
}

const SET_PENDING = "ui/setPendingRequests";

export const setPendingRequests = (count: number) => ({ type: SET_PENDING, payload: count });

export default function uiReducer(state: UiState = { pendingRequests: null }, action: any): UiState {
  return action.type === SET_PENDING ? { ...state, pendingRequests: action.payload } : state;
}
