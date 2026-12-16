import { useSelector } from "react-redux";
import { Navigate, Route, Routes } from "react-router-dom";
import AdminLayout from "./base/Layout/AdminLayout";
import { ACCESS_REQUESTS, ADMINS, AUDIT_LOG, CHANGE_PASSWORD, DASHBOARD, LOGIN, MY_PASSWORD, ROOT, TREES, USERS } from "./constants/RouteUrls";
import AccessRequests from "./modules/AdminModule/AccessRequests/AccessRequests";
import Admins from "./modules/AdminModule/Admins/Admins";
import AuditLog from "./modules/AdminModule/AuditLog/AuditLog";
import Dashboard from "./modules/AdminModule/Dashboard/Dashboard";
import MyPassword from "./modules/AdminModule/MyPassword/MyPassword";
import Trees from "./modules/AdminModule/Trees/Trees";
import Users from "./modules/AdminModule/Users/Users";
import ChangePassword from "./modules/AuthModule/ChangePassword";
import Login from "./modules/AuthModule/Login";
import { PublicOnly, RequireAdmin, RequirePasswordChange, RequireSuperAdmin } from "./modules/Routes/RouteGuards";
import { RootState } from "./redux/rootReducer";

const AppRoutes = () => {
  const role = useSelector((state: RootState) => state.auth.admin?.adminRole);
  return (
    <Routes>
      <Route path={LOGIN} element={<PublicOnly><Login /></PublicOnly>} />
      <Route path={CHANGE_PASSWORD} element={<RequirePasswordChange><ChangePassword /></RequirePasswordChange>} />
      <Route element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
        <Route path={DASHBOARD} element={<Dashboard />} />
        <Route path={ACCESS_REQUESTS} element={<AccessRequests />} />
        <Route path={USERS} element={<Users />} />
        <Route path={TREES} element={<Trees />} />
        <Route path={ADMINS} element={<RequireSuperAdmin role={role}><Admins /></RequireSuperAdmin>} />
        <Route path={AUDIT_LOG} element={<AuditLog />} />
        <Route path={MY_PASSWORD} element={<MyPassword />} />
      </Route>
      <Route path={ROOT} element={<Navigate to={DASHBOARD} replace />} />
      <Route path="*" element={<Navigate to={ROOT} replace />} />
    </Routes>
  );
};

export default AppRoutes;
