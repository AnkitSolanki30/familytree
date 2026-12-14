import axios from "axios";
import * as Sentry from "@sentry/react";
import { errorNotification } from "../base/Notifications/Notifications";
import { ACCESS_TOKEN, SELECTED_TREE, SOMETHING_WENT_WRONG, base_url } from "../constants/Strings";
import { LOGIN } from "../constants/RouteUrls";
import { clearAllCookies, getCookie } from "./cookieUtils";

/**
 * THE axios instance. Components never call axios directly; they dispatch a thunk
 * from redux/<Area>/<Feature>/<Feature>Actions.ts which uses this instance.
 */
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
    if (!error?.config?.silent) errorNotification(message);
    if (!status || status >= 500) Sentry.captureException(error);
    return Promise.reject(error);
  },
);
