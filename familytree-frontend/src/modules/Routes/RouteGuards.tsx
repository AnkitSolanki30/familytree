import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { CHANGE_PASSWORD, HOME, LOGIN } from "../../constants/RouteUrls";
import { isPasswordChangeRequired, isSignedIn } from "../../utils/session";

/** Only for signed-in users; others go to sign in. */
export const RequireAuth = ({ children }: { children: ReactNode }) => {
  const location = useLocation();
  if (!isSignedIn()) return <Navigate to={LOGIN} replace state={{ from: location.pathname }} />;
  if (isPasswordChangeRequired()) return <Navigate to={CHANGE_PASSWORD} replace />;
  return <>{children}</>;
};

/** "Choose your password": only for signed-in users who still have a temporary password. */
export const RequirePasswordChange = ({ children }: { children: ReactNode }) => {
  if (!isSignedIn()) return <Navigate to={LOGIN} replace />;
  if (!isPasswordChangeRequired()) return <Navigate to={HOME} replace />;
  return <>{children}</>;
};

/** Sign-in pages: signed-in users go straight to the app. */
export const PublicOnly = ({ children }: { children: ReactNode }) => {
  if (isSignedIn()) return <Navigate to={isPasswordChangeRequired() ? CHANGE_PASSWORD : HOME} replace />;
  return <>{children}</>;
};
