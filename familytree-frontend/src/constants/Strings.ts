// Env-derived strings. Read env only here.
export const base_url: string = import.meta.env.VITE_REACT_APP_BASE_URL || "/api";
export const environment: string = import.meta.env.VITE_BASE_ENVIRONMENT || "development";
export const sentry_dsn: string = import.meta.env.VITE_REACT_SENTRY_DSN || "";
export const google_client_id: string = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

export const ACCESS_TOKEN = "ACCESS_TOKEN";
export const SELECTED_TREE = "SELECTED_TREE";
/** Set after signing in with a temporary password: "keep" or "session" (the keep-me-signed-in choice). */
export const PASSWORD_CHANGE = "PASSWORD_CHANGE";
export const SOMETHING_WENT_WRONG = "Something went wrong. Please try again.";
