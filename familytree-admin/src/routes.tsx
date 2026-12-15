import { Navigate, Route, Routes } from "react-router-dom";
import AdminLayout from "./base/Layout/AdminLayout";
import { ACCESS_REQUESTS, LOGIN, ROOT } from "./constants/RouteUrls";
import AccessRequests from "./modules/AdminModule/AccessRequests/AccessRequests";
import Login from "./modules/AuthModule/Login";
import { PublicOnly, RequireAdmin } from "./modules/Routes/RouteGuards";

const AppRoutes = () => (
  <Routes>
    <Route path={LOGIN} element={<PublicOnly><Login /></PublicOnly>} />
    <Route element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
      <Route path={ACCESS_REQUESTS} element={<AccessRequests />} />
    </Route>
    <Route path={ROOT} element={<Navigate to={ACCESS_REQUESTS} replace />} />
    <Route path="*" element={<Navigate to={ROOT} replace />} />
  </Routes>
);

export default AppRoutes;
