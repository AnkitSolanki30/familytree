import { ADMIN_ACCESS_TOKEN, ADMIN_PASSWORD_CHANGE } from "../constants/Strings";
import { getCookie, removeCookie, setCookie } from "./cookieUtils";

const LOGOUT_EVENT = "ft_admin_logout";

/** Saves the admin JWT. Kept 30 days when "keep me signed in", otherwise until the browser closes. */
export const saveSession = (token: string, keepSignedIn: boolean) => {
  setCookie(ADMIN_ACCESS_TOKEN, token, keepSignedIn ? 30 : undefined);
};

export const getToken = (): string => getCookie(ADMIN_ACCESS_TOKEN);
export const isSignedIn = (): boolean => !!getToken();

/**
 * Ends the admin session in this tab and tells other admin tabs. Only the admin cookie is
 * removed, so a family-site session in the same browser is left alone.
 */
export const clearSession = () => {
  removeCookie(ADMIN_ACCESS_TOKEN);
  removeCookie(ADMIN_PASSWORD_CHANGE);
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

/** A new admin signed in with a temporary password and must choose their own before using the console. */
export const markPasswordChangeRequired = (keepSignedIn: boolean) =>
  setCookie(ADMIN_PASSWORD_CHANGE, keepSignedIn ? "keep" : "session", keepSignedIn ? 30 : undefined);
export const isPasswordChangeRequired = (): boolean => !!getCookie(ADMIN_PASSWORD_CHANGE);
export const passwordChangeKeepsSignedIn = (): boolean => getCookie(ADMIN_PASSWORD_CHANGE) === "keep";
export const clearPasswordChangeRequired = () => removeCookie(ADMIN_PASSWORD_CHANGE);
