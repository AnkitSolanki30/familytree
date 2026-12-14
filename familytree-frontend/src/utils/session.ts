import { ACCESS_TOKEN, SELECTED_TREE } from "../constants/Strings";
import { clearAllCookies, getCookie, removeCookie, setCookie } from "./cookieUtils";

const LOGOUT_EVENT = "ft_logout";

/** Saves the JWT. Kept 30 days when "keep me signed in", otherwise until the browser closes. */
export const saveSession = (token: string, keepSignedIn: boolean) => {
  setCookie(ACCESS_TOKEN, token, keepSignedIn ? 30 : undefined);
};

export const isSignedIn = (): boolean => !!getCookie(ACCESS_TOKEN);

/** Ends the session in this tab and tells other open tabs to sign out too. */
export const clearSession = () => {
  clearAllCookies();
  try {
    localStorage.setItem(LOGOUT_EVENT, String(Date.now()));
  } catch {
    /* storage may be unavailable */
  }
};

export const onSignedOutElsewhere = (handler: () => void) => {
  const listener = (e: StorageEvent) => {
    if (e.key === LOGOUT_EVENT) handler();
  };
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
};

export const getSelectedTree = (): string => getCookie(SELECTED_TREE);
export const setSelectedTree = (treeId: string) => setCookie(SELECTED_TREE, treeId, 365);
export const clearSelectedTree = () => removeCookie(SELECTED_TREE);
