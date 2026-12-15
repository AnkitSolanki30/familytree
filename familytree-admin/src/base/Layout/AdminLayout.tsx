import { useEffect } from "react";
import { useSelector } from "react-redux";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { ACCESS_REQUESTS, LOGIN } from "../../constants/RouteUrls";
import { useAppDispatch } from "../../redux/HooksRedux";
import { RootState } from "../../redux/rootReducer";
import { getMe } from "../../redux/Admin/Auth/AuthActions";
import { resetAuth } from "../../redux/Admin/Auth/AuthSlice";
import { clearSession, onSignedOutElsewhere } from "../../utils/session";
import "./AdminLayout.scss";

export const ROLE_LABELS: Record<string, string> = { super_admin: "Super admin", support: "Support" };

/** Side menu + page. Loads the signed-in admin once (a non-admin or expired token is sent to sign in). */
const AdminLayout = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const admin = useSelector((state: RootState) => state.auth.admin);

  useEffect(() => {
    if (!admin) {
      dispatch(getMe()).catch(() => {
        clearSession();
        navigate(LOGIN, { replace: true });
      });
    }
  }, [admin, dispatch, navigate]);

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
        <NavLink to={ACCESS_REQUESTS} className="nav_link">
          Access requests
        </NavLink>
        <div className="nav_footer">
          <div className="fw-semibold text-white text-truncate">{admin?.name}</div>
          <div className="text-truncate">{admin ? ROLE_LABELS[admin.adminRole] : ""}</div>
          <button type="button" className="btn btn-link p-0 mt-2" onClick={signOut}>
            Sign out
          </button>
        </div>
      </nav>
      <main className="admin_main">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
