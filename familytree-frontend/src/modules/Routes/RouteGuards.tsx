import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { HOME, LOGIN } from "../../constants/RouteUrls";
import { isSignedIn } from "../../utils/session";

/** Only for signed-in users; others go to sign in. */
export const RequireAuth = ({ children }: { children: ReactNode }) => {
  const location = useLocation();
  if (!isSignedIn()) return <Navigate to={LOGIN} replace state={{ from: location.pathname }} />;
  return <>{children}</>;
};

/** Sign-in pages: signed-in users go straight to the app. */
export const PublicOnly = ({ children }: { children: ReactNode }) => {
  if (isSignedIn()) return <Navigate to={HOME} replace />;
  return <>{children}</>;
};
