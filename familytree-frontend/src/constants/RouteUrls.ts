// Every route path lives here. Never hard-code paths in components.
export const ROOT = "/";
export const STATUS = "/status";

// Auth (public)
export const LOGIN = "/auth/login";
export const SIGNUP = "/auth/signup";
export const FORGOT_PASSWORD = "/auth/forgot-password";
export const RESET_PASSWORD = "/auth/reset-password";
export const VERIFY_EMAIL = "/auth/verify-email";
export const CHANGE_PASSWORD = "/auth/change-password";
export const INVITE = "/invite/:token";

// App (signed in)
export const APP = "/app";
export const ONBOARDING = APP + "/onboarding";
export const HOME = APP + "/home";
export const TREE_VIEW = APP + "/tree";
export const PEOPLE_BOARD = APP + "/people";
export const PERSON_FORM_ADD = APP + "/people/add";
export const PERSON_PROFILE = APP + "/people/:personId";
export const PERSON_FORM_EDIT = APP + "/people/:personId/edit";
export const SETTINGS = APP + "/settings";

/** Fills ":param" placeholders: buildUrl(PERSON_PROFILE, { personId }) */
export const buildUrl = (path: string, params: Record<string, string>): string =>
  Object.keys(params).reduce((url, key) => url.replace(`:${key}`, encodeURIComponent(params[key])), path);
