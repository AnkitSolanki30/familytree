import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { CHANGE_PASSWORD, DASHBOARD, LOGIN } from "../../constants/RouteUrls";
import { isPasswordChangeRequired, isSignedIn } from "../../utils/session";

/** Only for signed-in admins; others go to sign in. The API checks the admin role on every call. */
export const RequireAdmin = ({ children }: { children: ReactNode }) => {
  if (!isSignedIn()) return <Navigate to={LOGIN} replace />;
  if (isPasswordChangeRequired()) return <Navigate to={CHANGE_PASSWORD} replace />;
  return <>{children}</>;
};

/** Pages only super admins may open (the API refuses support admins too). */
export const RequireSuperAdmin = ({ role, children }: { role?: string; children: ReactNode }) => {
  if (role && role !== "super_admin") return <Navigate to={DASHBOARD} replace />;
  return <>{children}</>;
};

/** "Choose your password": only while a temporary password must still be replaced. */
export const RequirePasswordChange = ({ children }: { children: ReactNode }) => {
  if (!isSignedIn()) return <Navigate to={LOGIN} replace />;
  if (!isPasswordChangeRequired()) return <Navigate to={DASHBOARD} replace />;
  return <>{children}</>;
};

/** The sign-in page: signed-in admins go straight to the console. */
export const PublicOnly = ({ children }: { children: ReactNode }) => {
  if (isSignedIn()) return <Navigate to={isPasswordChangeRequired() ? CHANGE_PASSWORD : DASHBOARD} replace />;
  return <>{children}</>;
};
