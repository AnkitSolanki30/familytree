import axios from "axios";
import * as Sentry from "@sentry/react";
import { errorNotification } from "../base/Notifications/Notifications";
import { ACCESS_TOKEN, SELECTED_TREE, SOMETHING_WENT_WRONG, base_url } from "../constants/Strings";
import { CHANGE_PASSWORD, LOGIN } from "../constants/RouteUrls";
import { clearAllCookies, getCookie } from "./cookieUtils";
import { markPasswordChangeRequired } from "./session";

/**
 * THE axios instance. Components never call axios directly; they dispatch a thunk
 * from redux/<Area>/<Feature>/<Feature>Actions.ts which uses this instance.
 */
/** The error code the API uses when a temporary password must be changed first. */
export const PASSWORD_CHANGE_REQUIRED = "Password Change Required";
/** The error code the API uses for a blocked account. */
export const ACCOUNT_BLOCKED = "Account Blocked";

export const instance = axios.create({ baseURL: base_url, timeout: 30000 });

instance.interceptors.request.use((config) => {
  const token = getCookie(ACCESS_TOKEN);
  if (token) config.headers.Authorization = token; // raw JWT, no "Bearer"
  const treeId = getCookie(SELECTED_TREE);
  if (treeId) config.headers["X-Tree-Id"] = treeId;
  config.headers["X-User-Consent"] = "true";
  return config;
});

instance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const message = error?.response?.data?.message || SOMETHING_WENT_WRONG;
    if (status === 401 && !window.location.pathname.startsWith(LOGIN)) {
      clearAllCookies();
      window.location.href = LOGIN;
      return Promise.reject(error);
    }
    // Blocked by an admin: end the session here too.
    if (status === 403 && error?.response?.data?.error === ACCOUNT_BLOCKED) {
      clearAllCookies();
      if (!window.location.pathname.startsWith(LOGIN)) {
        window.location.href = LOGIN;
        return Promise.reject(error);
      }
    }
    // Signed in with a temporary password (maybe on another device): choose a new one first.
    if (status === 403 && error?.response?.data?.error === PASSWORD_CHANGE_REQUIRED) {
      markPasswordChangeRequired(true);
      if (!window.location.pathname.startsWith(CHANGE_PASSWORD)) window.location.href = CHANGE_PASSWORD;
      return Promise.reject(error);
    }
    if (!error?.config?.silent) errorNotification(message);
    if (!status || status >= 500) Sentry.captureException(error);
    return Promise.reject(error);
  },
);
