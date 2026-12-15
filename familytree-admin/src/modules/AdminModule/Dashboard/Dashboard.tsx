import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import CustomLoader from "../../../base/Loader/CustomLoader";
import StatusPill from "../../../base/StatusPill/StatusPill";
import { ACCESS_REQUESTS, USERS } from "../../../constants/RouteUrls";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { getDashboard } from "../../../redux/Admin/Dashboard/DashboardActions";
import { ConditionalRender } from "../../../utils/helpers";
import "./Dashboard.scss";

interface Summary {
  users: number;
  newUsers: number;
  activeUsers: number;
  trees: number;
  treesInBin: number;
  people: number;
  signupsPerDay: Array<{ day: string; count: number }>;
  attention: { pendingRequests: number; pendingPasswordResets: number; expiredTempPasswords: number; blockedUsers: number };
}

const dayLabel = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** Platform figures. Counts only — no family tree contents are shown in the admin console. */
const Dashboard = () => {
  const dispatch = useAppDispatch();
  const [data, setData] = useState<Summary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    dispatch(getDashboard())
      .then((response: any) => setData(response.data.data))
      .catch(() => setFailed(true));
  }, [dispatch]);

  const max = Math.max(1, ...(data?.signupsPerDay ?? []).map((d) => d.count));
  const totalSignups = (data?.signupsPerDay ?? []).reduce((sum, d) => sum + d.count, 0);

  return (
    <div id="admin_dashboard" className="admin_page d-flex flex-column gap-4">
      <div>
        <h1 className="h3 m-0">Dashboard</h1>
        <p className="text-muted m-0 mt-1">How FamilyTree is doing. Figures update when you open the page.</p>
      </div>
      <ConditionalRender condition={!data && !failed}>
        <CustomLoader />
      </ConditionalRender>
      <ConditionalRender condition={failed}>
        <p className="text-muted">The figures could not be loaded. Please reload the page.</p>
      </ConditionalRender>
      <ConditionalRender condition={data}>
        <div className="stat_grid">
          <div className="admin_card stat_card">
            <div className="stat_label">Users</div>
            <div className="stat_value" data-testid="stat-users">{data?.users}</div>
            <div className="stat_note">{data?.newUsers} new in the last 7 days</div>
          </div>
          <div className="admin_card stat_card">
            <div className="stat_label">Active users</div>
            <div className="stat_value" data-testid="stat-active">{data?.activeUsers}</div>
            <div className="stat_note">signed in within 30 days</div>
          </div>
          <div className="admin_card stat_card">
            <div className="stat_label">Family trees</div>
            <div className="stat_value" data-testid="stat-trees">{data?.trees}</div>
            <div className="stat_note">{data?.treesInBin} deleted, in the bin</div>
          </div>
          <div className="admin_card stat_card">
            <div className="stat_label">People in trees</div>
            <div className="stat_value" data-testid="stat-people">{data?.people}</div>
            <div className="stat_note">across all trees</div>
          </div>
        </div>
        <div className="dashboard_row">
          <section className="admin_card signups_card" aria-labelledby="signups_title">
            <h2 id="signups_title" className="h6 fw-bold m-0">Sign-ups per day</h2>
            <p className="small text-muted mt-1 mb-3">Last 14 days, India time · {totalSignups} in total</p>
            <div className="bar_chart" role="img" aria-label={`Sign-ups per day for the last 14 days, ${totalSignups} in total`}>
              {data?.signupsPerDay.map((d) => (
                <div key={d.day} className="bar_col" title={`${dayLabel(d.day)}: ${d.count}`}>
                  <span className="bar_value">{d.count || ""}</span>
                  <div className="bar" style={{ height: `${Math.round((d.count / max) * 140)}px` }} />
                  <span className="bar_day">{dayLabel(d.day)}</span>
                </div>
              ))}
            </div>
          </section>
          <section className="admin_card d-flex flex-column gap-2" aria-labelledby="attention_title">
            <h2 id="attention_title" className="h6 fw-bold m-0 mb-1">Needs your attention</h2>
            <Link to={ACCESS_REQUESTS} className="attention_link">
              Access requests waiting <StatusPill text={String(data?.attention.pendingRequests ?? 0)} kind={data?.attention.pendingRequests ? "amber" : "grey"} />
            </Link>
            <Link to={`${ACCESS_REQUESTS}?view=resets`} className="attention_link">
              Password resets waiting{" "}
              <StatusPill text={String(data?.attention.pendingPasswordResets ?? 0)} kind={data?.attention.pendingPasswordResets ? "amber" : "grey"} />
            </Link>
            <Link to={`${USERS}?filter=mustChangePassword`} className="attention_link">
              Temporary passwords expired <StatusPill text={String(data?.attention.expiredTempPasswords ?? 0)} kind={data?.attention.expiredTempPasswords ? "red" : "grey"} />
            </Link>
            <Link to={`${USERS}?filter=blocked`} className="attention_link">
              Blocked users <StatusPill text={String(data?.attention.blockedUsers ?? 0)} kind="grey" />
            </Link>
          </section>
        </div>
      </ConditionalRender>
    </div>
  );
};

export default Dashboard;
