import axios from "axios";
import * as Sentry from "@sentry/react";
import { errorNotification } from "../base/Notifications/Notifications";
import { CHANGE_PASSWORD, LOGIN } from "../constants/RouteUrls";
import { SOMETHING_WENT_WRONG, base_url } from "../constants/Strings";
import { clearSession, getToken, markPasswordChangeRequired } from "./session";

/**
 * THE axios instance. Components never call axios directly; they dispatch a thunk
 * from redux/<Area>/<Feature>Actions.ts which uses this instance.
 */
/** The error code the API uses when a temporary password must be changed first. */
export const PASSWORD_CHANGE_REQUIRED = "Password Change Required";

export const instance = axios.create({ baseURL: base_url, timeout: 30000 });

instance.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = token; // raw JWT, no "Bearer"
  return config;
});

instance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const message = error?.response?.data?.message || SOMETHING_WENT_WRONG;
    const blocked = status === 403 && error?.response?.data?.error === "Account Blocked";
    if ((status === 401 || blocked) && !window.location.pathname.startsWith(LOGIN)) {
      clearSession();
      window.location.href = LOGIN;
      return Promise.reject(error);
    }
    if (status === 403 && error?.response?.data?.error === PASSWORD_CHANGE_REQUIRED) {
      markPasswordChangeRequired(false);
      if (!window.location.pathname.startsWith(CHANGE_PASSWORD)) window.location.href = CHANGE_PASSWORD;
      return Promise.reject(error);
    }
    if (!error?.config?.silent) errorNotification(message);
    if (!status || status >= 500) Sentry.captureException(error);
    return Promise.reject(error);
  },
);
