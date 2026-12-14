import { Dropdown } from "react-bootstrap";
import { useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import GlobalSearch from "./GlobalSearch";
import TreeSwitcher from "./TreeSwitcher";
import { HOME, LOGIN, SETTINGS } from "../../constants/RouteUrls";
import { useAppDispatch } from "../../redux/HooksRedux";
import { resetCommon } from "../../redux/CommonAPI/commonSlice";
import { clearSession } from "../../utils/session";
import { initials } from "../../utils/helpers";

const Topbar = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useSelector((state: any) => state.common.userProfile || null);

  const signOut = () => {
    clearSession();
    dispatch(resetCommon());
    navigate(LOGIN);
  };

  return (
    <header className="app_topbar d-flex align-items-center gap-3">
      <Link to={HOME} className="app_logo d-flex align-items-center gap-2">
        <img src="/images/logo.svg" alt="" width={26} height={26} />
        <span>FamilyTree</span>
      </Link>
      <TreeSwitcher />
      <GlobalSearch />
      <div className="ms-auto d-flex align-items-center gap-2">
        <Dropdown align="end">
          <Dropdown.Toggle variant="light" className="account_toggle" id="account_menu" aria-label="Account menu">
            <span className="avatar_circle">{initials(user?.name)}</span>
          </Dropdown.Toggle>
          <Dropdown.Menu>
            <Dropdown.Header>
              <div className="fw-semibold text-body">{user?.name}</div>
              <div className="small">{user?.email || user?.phoneMasked}</div>
            </Dropdown.Header>
            <Dropdown.Item onClick={() => navigate(SETTINGS)}>Settings</Dropdown.Item>
            <Dropdown.Divider />
            <Dropdown.Item onClick={signOut}>Sign out</Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown>
      </div>
    </header>
  );
};

export default Topbar;
