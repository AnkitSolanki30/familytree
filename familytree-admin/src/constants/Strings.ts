// Env-derived strings. Read env only here.
export const base_url: string = import.meta.env.VITE_REACT_APP_BASE_URL || "/api";
export const environment: string = import.meta.env.VITE_BASE_ENVIRONMENT || "development";
export const sentry_dsn: string = import.meta.env.VITE_REACT_SENTRY_DSN || "";

// Its own cookie name: on localhost the family site and the admin console share cookies.
export const ADMIN_ACCESS_TOKEN = "ADMIN_ACCESS_TOKEN";
export const SOMETHING_WENT_WRONG = "Something went wrong. Please try again.";
/** Set after signing in with a temporary password: the admin must choose their own first. */
export const ADMIN_PASSWORD_CHANGE = "ADMIN_PASSWORD_CHANGE";
