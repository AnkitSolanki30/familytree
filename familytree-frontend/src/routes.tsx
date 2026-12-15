import { useEffect } from "react";
import { useSelector } from "react-redux";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import AppLayout from "./base/Layout/AppLayout";
import {
  APP,
  CHANGE_PASSWORD,
  FORGOT_PASSWORD,
  HOME,
  LOGIN,
  RESET_PASSWORD,
  ROOT,
  SIGNUP,
  STATUS,
  VERIFY_EMAIL,
} from "./constants/RouteUrls";
import ChangePassword from "./modules/AuthModule/ChangePassword";
import ForgotPassword from "./modules/AuthModule/ForgotPassword";
import Login from "./modules/AuthModule/Login";
import ResetPassword from "./modules/AuthModule/ResetPassword";
import Signup from "./modules/AuthModule/Signup";
import VerifyEmail from "./modules/AuthModule/VerifyEmail";
import { PublicOnly, RequireAuth, RequirePasswordChange } from "./modules/Routes/RouteGuards";
import { userRoutes } from "./modules/Routes/UserRoutes/UserRoutes";
import SetupStatus from "./modules/UserModule/SetupStatus/SetupStatus";
import { useAppDispatch } from "./redux/HooksRedux";
import { resetCommon } from "./redux/CommonAPI/commonSlice";
import { isSignedIn, onSignedOutElsewhere } from "./utils/session";

const TOKEN_CHECK_MS = 30 * 1000;

/**
 * Top-level routes, plus:
 *  - token watcher: leaves the app when the session cookie disappears (expiry, sign-out)
 *  - cross-tab logout: signing out in one tab signs out every tab
 */
const AppRoutes = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const permissions: string[] = useSelector((state: any) => state.common.permissions || []);

  useEffect(() => {
    const leave = () => {
      dispatch(resetCommon());
      navigate(LOGIN, { replace: true });
    };
    const stop = onSignedOutElsewhere(leave);
    const timer = setInterval(() => {
      if (window.location.pathname.startsWith(APP) && !isSignedIn()) leave();
    }, TOKEN_CHECK_MS);
    return () => {
      stop();
      clearInterval(timer);
    };
  }, [dispatch, navigate]);

  return (
    <Routes location={location}>
      <Route path={LOGIN} element={<PublicOnly><Login /></PublicOnly>} />
      <Route path={SIGNUP} element={<PublicOnly><Signup /></PublicOnly>} />
      <Route path={FORGOT_PASSWORD} element={<PublicOnly><ForgotPassword /></PublicOnly>} />
      <Route path={RESET_PASSWORD} element={<ResetPassword />} />
      <Route path={VERIFY_EMAIL} element={<VerifyEmail />} />
      <Route path={CHANGE_PASSWORD} element={<RequirePasswordChange><ChangePassword /></RequirePasswordChange>} />
      <Route path={STATUS} element={<SetupStatus />} />

      <Route path={APP} element={<RequireAuth><AppLayout /></RequireAuth>}>
        <Route index element={<Navigate to={HOME} replace />} />
        {userRoutes.map((route) => (
          <Route
            key={route.path}
            path={route.path}
            element={!route.permission || permissions.includes(route.permission) ? route.element : <Navigate to={HOME} replace />}
          />
        ))}
      </Route>

      <Route path={ROOT} element={<Navigate to={isSignedIn() ? HOME : LOGIN} replace />} />
      <Route path="*" element={<Navigate to={ROOT} replace />} />
    </Routes>
  );
};

export default AppRoutes;
