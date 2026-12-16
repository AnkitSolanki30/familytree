import { useEffect } from "react";
import { useSelector } from "react-redux";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { ACCESS_REQUESTS, ADMINS, AUDIT_LOG, DASHBOARD, LOGIN, MY_PASSWORD, TREES, USERS } from "../../constants/RouteUrls";
import { ROLE_LABELS } from "../../constants/Labels";
import { useAppDispatch } from "../../redux/HooksRedux";
import { RootState } from "../../redux/rootReducer";
import { getMe } from "../../redux/Admin/Auth/AuthActions";
import { listAccessRequests } from "../../redux/Admin/AccessRequests/AccessRequestsActions";
import { listPasswordResets } from "../../redux/Admin/PasswordResets/PasswordResetsActions";
import { setPendingRequests, setPendingResets } from "../../redux/Admin/Ui/UiSlice";
import { resetAuth } from "../../redux/Admin/Auth/AuthSlice";
import { clearSession, onSignedOutElsewhere } from "../../utils/session";
import "./AdminLayout.scss";

/** Side menu + page. Loads the signed-in admin once (a non-admin or expired token is sent to sign in). */
const AdminLayout = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const admin = useSelector((state: RootState) => state.auth.admin);
  const pendingRequests = useSelector((state: RootState) => state.ui.pendingRequests);
  const pendingResets = useSelector((state: RootState) => state.ui.pendingResets);
  const pending = (pendingRequests ?? 0) + (pendingResets ?? 0);

  useEffect(() => {
    if (!admin) {
      dispatch(getMe()).catch(() => {
        clearSession();
        navigate(LOGIN, { replace: true });
      });
    }
  }, [admin, dispatch, navigate]);

  // The waiting count beside "Access requests": sign-up requests plus password resets
  // (the requests page keeps both up to date).
  useEffect(() => {
    dispatch(listAccessRequests({ status: "pending", page: 1, limit: 1 }))
      .then((response: any) => dispatch(setPendingRequests(response?.data?.meta?.summary?.pending ?? 0)))
      .catch(() => undefined);
    dispatch(listPasswordResets({ status: "pending", page: 1, limit: 1 }))
      .then((response: any) => dispatch(setPendingResets(response?.data?.meta?.summary?.pending ?? 0)))
      .catch(() => undefined);
  }, [dispatch]);

  useEffect(
    () =>
      onSignedOutElsewhere(() => {
        dispatch(resetAuth());
        navigate(LOGIN, { replace: true });
      }),
    [dispatch, navigate],
  );

  const signOut = () => {
    clearSession();
    dispatch(resetAuth());
    navigate(LOGIN, { replace: true });
  };

  return (
    <div id="admin_layout">
      <nav className="admin_nav" aria-label="Admin">
        <div className="brand">
          <img src="/images/logo.svg" alt="" width={24} height={24} />
          FamilyTree Admin
        </div>
        <NavLink to={DASHBOARD} className="nav_link">
          Dashboard
        </NavLink>
        <NavLink to={ACCESS_REQUESTS} className="nav_link">
          Access requests
          {pending ? <span className="nav_count" aria-label={`${pending} waiting`}>{pending}</span> : null}
        </NavLink>
        <NavLink to={USERS} className="nav_link">
          Users
        </NavLink>
        <NavLink to={TREES} className="nav_link">
          Trees
        </NavLink>
        {admin?.adminRole === "super_admin" ? (
          <NavLink to={ADMINS} className="nav_link">
            Admins
          </NavLink>
        ) : null}
        <NavLink to={AUDIT_LOG} className="nav_link">
          Audit log
        </NavLink>
        <div className="nav_footer">
          <div className="fw-semibold text-white text-truncate">{admin?.name}</div>
          <div className="text-truncate">{admin ? ROLE_LABELS[admin.adminRole] : ""}</div>
          <div className="d-flex flex-column align-items-start gap-1 mt-2">
            <NavLink to={MY_PASSWORD} className="btn btn-link p-0">
              Change password
            </NavLink>
            <button type="button" className="btn btn-link p-0" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </nav>
      <main className="admin_main">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
