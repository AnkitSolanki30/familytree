import { NavLink } from "react-router-dom";
import { useSelector } from "react-redux";
import { HOME, PEOPLE_BOARD, SETTINGS, TREE_VIEW } from "../../constants/RouteUrls";

interface NavItem {
  to: string;
  label: string;
  icon: string;
}

// Later phases add their pages here (Media, Events, Places…).
const FAMILY: NavItem[] = [
  { to: HOME, label: "Home", icon: "/images/home.svg" },
  { to: TREE_VIEW, label: "Family tree", icon: "/images/tree.svg" },
  { to: PEOPLE_BOARD, label: "People", icon: "/images/people.svg" },
];
const MANAGE: NavItem[] = [{ to: SETTINGS, label: "Settings", icon: "/images/settings.svg" }];

const Section = ({ title, items }: { title: string; items: NavItem[] }) => (
  <>
    <div className="sidebar_section">{title}</div>
    {items.map((item) => (
      <NavLink key={item.to} to={item.to} className={({ isActive }) => `sidebar_link${isActive ? " active" : ""}`}>
        <img src={item.icon} alt="" width={18} height={18} />
        {item.label}
      </NavLink>
    ))}
  </>
);

const Sidebar = () => {
  const usage = useSelector((state: any) => state.common.currentTree?.usage || null);
  const percent = usage?.peopleLimit ? Math.min(100, Math.round((usage.people / usage.peopleLimit) * 100)) : 0;
  return (
    <nav className="app_sidebar d-flex flex-column" aria-label="Main">
      <Section title="Family" items={FAMILY} />
      <Section title="Manage" items={MANAGE} />
      {usage?.peopleLimit ? (
        <div className="usage_box mt-4">
          <div className="fw-bold small">Free plan</div>
          <div className="small text-muted">
            {usage.people} of {usage.peopleLimit} people
          </div>
          <div className="usage_bar" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="People used">
            <div style={{ width: `${percent}%` }} />
          </div>
        </div>
      ) : null}
    </nav>
  );
};

export default Sidebar;
