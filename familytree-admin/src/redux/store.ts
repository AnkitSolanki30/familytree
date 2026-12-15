import { legacy_createStore as createStore, applyMiddleware } from "redux";
import { thunk } from "redux-thunk";
import rootReducer, { RootState } from "./rootReducer";

/** Builds a store; tests pass preloaded state. */
export const makeStore = (preloadedState?: Partial<RootState>) =>
  createStore(rootReducer, preloadedState as any, applyMiddleware(thunk));

const store = makeStore();

export type AppDispatch = typeof store.dispatch;
export default store;
