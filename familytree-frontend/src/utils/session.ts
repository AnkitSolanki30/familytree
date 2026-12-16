import { ACCESS_TOKEN, PASSWORD_CHANGE, SELECTED_TREE } from "../constants/Strings";
import { clearAllCookies, getCookie, removeCookie, setCookie } from "./cookieUtils";

const LOGOUT_EVENT = "ft_logout";

/** Saves the JWT. Kept 30 days when "keep me signed in", otherwise until the browser closes. */
export const saveSession = (token: string, keepSignedIn: boolean) => {
  setCookie(ACCESS_TOKEN, token, keepSignedIn ? 30 : undefined);
};

export const isSignedIn = (): boolean => !!getCookie(ACCESS_TOKEN);

/**
 * Whether the current session was started with "keep me signed in": those tokens last 30 days,
 * the others 1 day. Read from the token itself, so a new session can keep the same choice.
 */
export const sessionKeepsSignedIn = (): boolean => {
  try {
    const payload = JSON.parse(atob(getCookie(ACCESS_TOKEN).split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.exp - payload.iat > 2 * 24 * 60 * 60;
  } catch {
    return false;
  }
};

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

/**
 * A user who signed in with a temporary password must choose their own before anything else.
 * The flag also remembers "keep me signed in" for the new session after the change.
 */
export const markPasswordChangeRequired = (keepSignedIn: boolean) =>
  setCookie(PASSWORD_CHANGE, keepSignedIn ? "keep" : "session", keepSignedIn ? 30 : undefined);
export const isPasswordChangeRequired = (): boolean => !!getCookie(PASSWORD_CHANGE);
export const passwordChangeKeepsSignedIn = (): boolean => getCookie(PASSWORD_CHANGE) !== "session";
export const clearPasswordChangeRequired = () => removeCookie(PASSWORD_CHANGE);
