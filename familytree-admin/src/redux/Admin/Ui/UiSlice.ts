export interface UiState {
  pendingRequests: number | null;
  pendingResets: number | null;
}

const SET_PENDING = "ui/setPendingRequests";
const SET_PENDING_RESETS = "ui/setPendingResets";

/** Sign-up requests waiting (shown in the menu and on the Access requests switch). */
export const setPendingRequests = (count: number) => ({ type: SET_PENDING, payload: count });
/** Password reset requests waiting. */
export const setPendingResets = (count: number) => ({ type: SET_PENDING_RESETS, payload: count });

export default function uiReducer(state: UiState = { pendingRequests: null, pendingResets: null }, action: any): UiState {
  if (action.type === SET_PENDING) return { ...state, pendingRequests: action.payload };
  if (action.type === SET_PENDING_RESETS) return { ...state, pendingResets: action.payload };
  return state;
}
