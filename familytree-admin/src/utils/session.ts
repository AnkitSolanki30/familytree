import { ADMIN_ACCESS_TOKEN } from "../constants/Strings";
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
