import { useEffect, useState } from "react";
import moment from "moment";
import { useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import CustomLoader from "../../../base/Loader/CustomLoader";
import TreeCanvas, { TreeViewData } from "../../../base/TreeCanvas/TreeCanvas";
import { PERSON_FORM_ADD, PERSON_PROFILE, SETTINGS, TREE_VIEW, buildUrl } from "../../../constants/RouteUrls";
import { PEOPLE_CREATE, TREE_EDIT } from "../../../constants/RolesPermission";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { getDashboard } from "../../../redux/UserModule/Dashboard/DashboardActions";
import { getTreeView } from "../../../redux/UserModule/TreeView/TreeViewActions";
import { ConditionalRender, ROLE_LABELS } from "../../../utils/helpers";
import "./Home.scss";

const greeting = (hour: number) => (hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");

const UPCOMING_LABEL: Record<string, string> = {
  birthday: "Birthday",
  anniversary: "Anniversary",
  deathAnniversary: "Remembrance",
};

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

/** Suggestion → add-person form prefilled with the relative and relation. */
export const suggestionUrl = (s: { personId: string | null; relation: string | null }) =>
  s.personId && s.relation ? `${PERSON_FORM_ADD}?relativeOf=${s.personId}&relation=${s.relation}` : `${PERSON_FORM_ADD}?isSelf=1`;

/** Home dashboard: greeting, stats, mini tree, next steps, recent activity, coming up. Page: /app/home */
const HomeBoard = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useSelector((state: any) => state.common.userProfile || null);
  const tree = useSelector((state: any) => state.common.currentTree || null);
  const permissions: string[] = useSelector((state: any) => state.common.permissions || []);
  const canCreate = permissions.includes(PEOPLE_CREATE);
  const now = moment();

  const [dash, setDash] = useState<any>(null);
  const [mini, setMini] = useState<TreeViewData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      try {
        const [d, t]: any = await Promise.all([dispatch(getDashboard()), dispatch(getTreeView({ mode: "immediate", ...(tree?.myPerson ? { focus: tree.myPerson } : {}) }))]);
        setDash(d?.data?.data || null);
        setMini(t?.data?.data || null);
      } catch (error) {
        console.error("catch error", error);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [dispatch, tree?._id, tree?.myPerson]);

  const stats = dash?.stats;

  return (
    <div id="home_screen">
      <div className="d-flex align-items-end flex-wrap gap-2">
        <div>
          <div className="text-muted">{now.format("dddd, D MMMM")}</div>
          <h1 className="h2 mt-1 mb-0">
            {greeting(now.hour())}, {user?.name?.split(" ")[0]}
          </h1>
        </div>
        <div className="ms-auto d-flex gap-2">
          <ConditionalRender condition={canCreate}>
            <Link to={PERSON_FORM_ADD} className="btn btn-primary">
              Add person
            </Link>
          </ConditionalRender>
          <Link to={TREE_VIEW} className="btn btn-outline-secondary">
            Open family tree
          </Link>
        </div>
      </div>

      <div className="row g-3 mt-2">
        <div className="col-md-3">
          <div className="ft_box h-100 stat_tile">
            <div className="text-muted small">Family tree</div>
            <div className="fs-5 fw-bold mt-1 text-truncate" data-testid="home-tree-name">
              {tree?.name}
            </div>
            <div className="small mt-1">
              Your role: {ROLE_LABELS[tree?.role]}
              <ConditionalRender condition={permissions.includes(TREE_EDIT)}>
                {" · "}
                <Link to={`${SETTINGS}?tab=tree`}>Edit</Link>
              </ConditionalRender>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="ft_box h-100 stat_tile">
            <div className="text-muted small">People</div>
            <div className="fs-2 fw-bold" data-testid="home-people-count">
              {stats?.people ?? tree?.usage?.people ?? 0}
            </div>
            <div className="small text-muted">
              {stats?.peopleThisMonth ? `+${stats.peopleThisMonth} this month` : "None added this month"}
              {tree?.usage?.peopleLimit ? ` · ${tree.usage.peopleLimit} on free plan` : ""}
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="ft_box h-100 stat_tile">
            <div className="text-muted small">Generations</div>
            <div className="fs-2 fw-bold" data-testid="home-generations">
              {stats?.generations ?? 0}
            </div>
            <div className="small text-muted">{stats?.earliestYear ? `Earliest known: ${stats.earliestYear}` : "Add birth years to see how far back"}</div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="ft_box h-100 stat_tile">
            <div className="text-muted small">Members</div>
            <div className="fs-2 fw-bold">{stats?.members ?? 1}</div>
            <div className="small text-muted">People who can see this tree</div>
          </div>
        </div>
      </div>

      <ConditionalRender condition={isLoading}>
        <CustomLoader label="Loading dashboard…" />
      </ConditionalRender>

      <ConditionalRender condition={!isLoading}>
        <div className="row g-3 mt-1">
          <div className="col-lg-8">
            <div className="ft_box">
              <div className="d-flex align-items-center mb-2">
                <h2 className="h5 mb-0">Your family</h2>
                <Link to={TREE_VIEW} className="ms-auto small">
                  Open full tree
                </Link>
              </div>
              <ConditionalRender condition={mini && mini.nodes.length}>
                <TreeCanvas
                  data={mini as TreeViewData}
                  interactive={false}
                  height={300}
                  label="Mini family tree"
                  onSelect={(id) => navigate(buildUrl(PERSON_PROFILE, { personId: id }))}
                />
              </ConditionalRender>
              <ConditionalRender condition={!mini || !mini.nodes.length}>
                <div className="text-center py-5 text-muted">
                  No one in the tree yet.
                  <ConditionalRender condition={canCreate}>
                    {" "}
                    <Link to={`${PERSON_FORM_ADD}?isSelf=1`}>Add yourself</Link> to begin.
                  </ConditionalRender>
                </div>
              </ConditionalRender>
            </div>

            <div className="ft_box mt-3">
              <h2 className="h5">Recent activity</h2>
              <ConditionalRender condition={!dash?.recentActivity?.length}>
                <p className="text-muted mb-0">Nothing yet. Changes to the tree will show here.</p>
              </ConditionalRender>
              <ul className="list-unstyled mb-0" data-testid="home-activity">
                {(dash?.recentActivity || []).map((a: any) => (
                  <li key={a._id} className="d-flex gap-2 py-2 border-bottom activity_row">
                    <span className="fw-semibold">{a.actor?.name || "Someone"}</span>
                    <span className="text-truncate">{a.description}</span>
                    <span className="ms-auto small text-muted text-nowrap">{moment(a.createdAt).fromNow()}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="col-lg-4 d-flex flex-column gap-3">
            <ConditionalRender condition={canCreate && dash?.suggestions?.length}>
              <div className="ft_box">
                <h2 className="h5">Next steps</h2>
                <ul className="list-unstyled mb-0" data-testid="home-suggestions">
                  {(dash?.suggestions || []).map((s: any) => (
                    <li key={`${s.code}_${s.personId}`} className="py-1">
                      <Link to={suggestionUrl(s)} className="suggestion_link d-flex align-items-center gap-2">
                        <span className="suggest_plus" aria-hidden="true">
                          +
                        </span>
                        {s.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </ConditionalRender>

            <div className="ft_box">
              <h2 className="h5">Coming up</h2>
              <ConditionalRender condition={!dash?.upcoming?.length}>
                <p className="text-muted small mb-0">Add full birth dates (day and month) to see birthdays and anniversaries here.</p>
              </ConditionalRender>
              <ul className="list-unstyled mb-0" data-testid="home-upcoming">
                {(dash?.upcoming || []).map((u: any) => (
                  <li key={`${u.kind}_${u.personIds.join("_")}`} className="d-flex align-items-center gap-3 py-2">
                    <div className="date_chip text-center">
                      <div className="small text-uppercase">{moment(u.date).format("MMM")}</div>
                      <div className="fw-bold">{moment(u.date).format("D")}</div>
                    </div>
                    <div>
                      <Link to={buildUrl(PERSON_PROFILE, { personId: u.personIds[0] })} className="fw-semibold">
                        {u.title}
                      </Link>
                      <div className="small text-muted">
                        {UPCOMING_LABEL[u.kind]}
                        {u.years ? ` · ${u.kind === "birthday" ? `turns ${u.years}` : `${ordinal(u.years)} year`}` : ""}
                        {" · "}
                        {u.daysAway === 0 ? "today" : u.daysAway === 1 ? "tomorrow" : `in ${u.daysAway} days`}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <ConditionalRender condition={tree?.description}>
              <div className="ft_box">
                <div className="text-muted small">About this tree</div>
                <div className="mt-1">{tree?.description}</div>
              </div>
            </ConditionalRender>
          </div>
        </div>
      </ConditionalRender>
    </div>
  );
};

export default HomeBoard;
