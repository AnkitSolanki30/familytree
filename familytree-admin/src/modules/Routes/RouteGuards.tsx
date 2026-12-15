import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { ACCESS_REQUESTS, LOGIN } from "../../constants/RouteUrls";
import { isSignedIn } from "../../utils/session";

/** Only for signed-in admins; others go to sign in. The API checks the admin role on every call. */
export const RequireAdmin = ({ children }: { children: ReactNode }) => {
  if (!isSignedIn()) return <Navigate to={LOGIN} replace />;
  return <>{children}</>;
};

/** The sign-in page: signed-in admins go straight to the console. */
export const PublicOnly = ({ children }: { children: ReactNode }) => {
  if (isSignedIn()) return <Navigate to={ACCESS_REQUESTS} replace />;
  return <>{children}</>;
};
