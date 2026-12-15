import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { ACCESS_REQUESTS } from "../../../constants/RouteUrls";
import { RootState } from "../../../redux/rootReducer";

interface Props {
  active: "signups" | "resets";
}

/** Switches the Access requests page between sign-up requests and password resets, with waiting counts. */
const RequestsSwitch = ({ active }: Props) => {
  const pendingRequests = useSelector((state: RootState) => state.ui.pendingRequests);
  const pendingResets = useSelector((state: RootState) => state.ui.pendingResets);
  const items = [
    { key: "signups", label: "Sign-up requests", to: ACCESS_REQUESTS, count: pendingRequests },
    { key: "resets", label: "Password resets", to: `${ACCESS_REQUESTS}?view=resets`, count: pendingResets },
  ];
  return (
    <nav className="requests_switch" aria-label="Request type">
      {items.map((item) => (
        <Link key={item.key} to={item.to} className="switch_link" aria-current={active === item.key ? "page" : undefined}>
          {item.label}
          {item.count ? (
            <span className="switch_count" aria-label={`${item.count} waiting`}>
              {item.count}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
};

export default RequestsSwitch;
