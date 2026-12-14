import { useSearchParams } from "react-router-dom";
import FormHeaderComponent from "../../../base/FormHeaderComponent/FormHeaderComponent";
import AccountSettings from "./AccountSettings";
import DeletedTrees from "./DeletedTrees";
import TreeSettings from "./TreeSettings";
import "./Settings.scss";

const TABS = [
  { key: "account", label: "My account" },
  { key: "tree", label: "This tree" },
  { key: "deleted", label: "Deleted trees" },
];

const SettingsBoard = () => {
  const [params, setParams] = useSearchParams();
  const active = TABS.some((t) => t.key === params.get("tab")) ? params.get("tab") : "account";

  return (
    <div id="settings_screen">
      <FormHeaderComponent title="Settings" />
      <div className="d-flex flex-wrap gap-4 align-items-start">
        <nav className="ft_box settings_nav" aria-label="Settings sections">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`settings_nav_item${active === tab.key ? " active" : ""}`}
              aria-current={active === tab.key ? "page" : undefined}
              onClick={() => setParams({ tab: tab.key })}
            >
              {tab.label}
            </button>
          ))}
        </nav>
        <div className="settings_content">
          {active === "account" && <AccountSettings />}
          {active === "tree" && <TreeSettings />}
          {active === "deleted" && <DeletedTrees />}
        </div>
      </div>
    </div>
  );
};

export default SettingsBoard;
