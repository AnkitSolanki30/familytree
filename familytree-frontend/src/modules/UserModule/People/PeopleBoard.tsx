import { useCallback, useEffect, useState } from "react";
import { Form, Nav } from "react-bootstrap";
import { useSelector } from "react-redux";
import { Link, useSearchParams } from "react-router-dom";
import moment from "moment";
import CustomLoader from "../../../base/Loader/CustomLoader";
import { successNotification } from "../../../base/Notifications/Notifications";
import StandardButton from "../../../base/StandardButton/StandardButton";
import StandardSelect from "../../../base/StandardSelect/StandardSelect";
import {
  PERSON_FORM_ADD,
  PERSON_PROFILE,
  buildUrl,
} from "../../../constants/RouteUrls";
import {
  PEOPLE_CREATE,
  PEOPLE_DELETE,
} from "../../../constants/RolesPermission";
import { useAppDispatch } from "../../../redux/HooksRedux";
import {
  listBin,
  listPeople,
  restorePerson,
} from "../../../redux/UserModule/People/PeopleActions";
import { ConditionalRender } from "../../../utils/helpers";
import { PageMetaI } from "../../../utils/interface";
import { MISSING_OPTIONS } from "../../../utils/personUtils";
import "./People.scss";

const LIMIT = 25;

const SORT_OPTIONS = [
  { value: "name", label: "Name (A–Z)" },
  { value: "birth", label: "Oldest first" },
  { value: "-birth", label: "Youngest first" },
  { value: "generation", label: "Generation" },
  { value: "recent", label: "Recently updated" },
];
const LIVING_OPTIONS = [
  { value: "true", label: "Living" },
  { value: "false", label: "Deceased" },
];
const CIRCLE_OPTIONS = [
  { value: "family", label: "Relatives" },
  { value: "friends", label: "Family friends" },
];
const BRANCH_OPTIONS = [
  { value: "father", label: "Father's side" },
  { value: "mother", label: "Mother's side" },
  { value: "spouse", label: "Spouse's side" },
];

/** People list with search, filters and paging; Bin tab for deleted people. Page: /app/people */
const PeopleBoard = () => {
  const dispatch = useAppDispatch();
  const [params, setParams] = useSearchParams();
  const permissions: string[] = useSelector(
    (state: any) => state.common.permissions || [],
  );
  const tree = useSelector((state: any) => state.common.currentTree || null);
  const tab =
    params.get("tab") === "bin" && permissions.includes(PEOPLE_DELETE)
      ? "bin"
      : "all";

  const [search, setSearch] = useState(params.get("search") || "");
  const [query, setQuery] = useState({
    search: params.get("search") || "",
    living: params.get("living") || "",
    branch: params.get("branch") || "",
    generation: params.get("generation") || "",
    gotra: params.get("gotra") || "",
    missing: params.get("missing") || "",
    unconnected: params.get("unconnected") || "",
    circle: params.get("circle") || "",
    sortBy: params.get("sortBy") || "name",
  });
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<any[]>([]);
  const [meta, setMeta] = useState<PageMetaI | null>(null);
  const [summary, setSummary] = useState<any>(null);
  const [filters, setFilters] = useState<{
    gotras: string[];
    generations: number[];
  }>({ gotras: [], generations: [] });
  const [bin, setBin] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [restoring, setRestoring] = useState("");

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      if (tab === "bin") {
        const response: any = await dispatch(listBin());
        setBin(response?.data?.data || []);
      } else {
        const clean = Object.fromEntries(
          Object.entries(query).filter(([, v]) => v),
        );
        const response: any = await dispatch(
          listPeople({ ...clean, page, limit: LIMIT }),
        );
        setRows(response?.data?.data || []);
        if (page === 1) {
          setMeta(response?.data?.meta || null);
          setSummary(response?.data?.summary || null);
          if (response?.data?.filters) setFilters(response.data.filters);
        }
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  }, [dispatch, query, page, tab]);

  useEffect(() => {
    load();
  }, [load]);

  // Search waits for typing to pause.
  useEffect(() => {
    const t = setTimeout(() => {
      if (search !== query.search) {
        setPage(1);
        setQuery((q) => ({ ...q, search }));
      }
    }, 350);
    return () => clearTimeout(t);
  }, [search, query.search]);

  const setFilter = (key: keyof typeof query) => (value: string) => {
    setPage(1);
    setQuery((q) => ({ ...q, [key]: value }));
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const clearFilters = () => {
    setSearch("");
    setPage(1);
    setQuery({
      search: "",
      living: "",
      branch: "",
      generation: "",
      gotra: "",
      missing: "",
      unconnected: "",
      circle: "",
      sortBy: query.sortBy,
    });
    setParams(new URLSearchParams(), { replace: true });
  };

  const switchTab = (key: string | null) => {
    const next = new URLSearchParams();
    if (key === "bin") next.set("tab", "bin");
    setParams(next);
  };

  const restore = async (id: string) => {
    setRestoring(id);
    try {
      const response: any = await dispatch(restorePerson(id));
      if (response?.status === 200) {
        successNotification(response?.data?.msg);
        load();
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setRestoring("");
    }
  };

  const filtered = Object.entries(query).some(([k, v]) => k !== "sortBy" && v);
  const totalPages = meta?.totalPages || 1;

  return (
    <div id="people_board_screen">
      <div className="d-flex align-items-center mb-3 gap-3">
        <div>
          <h1 className="h3 mb-1">People</h1>
          <ConditionalRender condition={summary}>
            <div className="text-muted small" data-testid="people-summary">
              {summary?.total} people · {summary?.living} living ·{" "}
              {summary?.deceased} deceased
              {summary?.unconnected
                ? ` · ${summary.unconnected} not linked`
                : ""}
              {summary?.nameUnknown
                ? ` · ${summary.nameUnknown} without a name`
                : ""}
              {summary?.friends
                ? ` · ${summary.friends} family friend${summary.friends === 1 ? "" : "s"}`
                : ""}
            </div>
          </ConditionalRender>
        </div>
        <ConditionalRender condition={permissions.includes(PEOPLE_CREATE)}>
          <Link to={PERSON_FORM_ADD} className="btn btn-primary ms-auto">
            Add person
          </Link>
        </ConditionalRender>
      </div>

      <ConditionalRender condition={permissions.includes(PEOPLE_DELETE)}>
        <Nav
          variant="tabs"
          activeKey={tab}
          onSelect={switchTab}
          className="mb-3"
          role="tablist"
        >
          <Nav.Item>
            <Nav.Link eventKey="all" role="tab" aria-selected={tab === "all"}>
              All people
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link eventKey="bin" role="tab" aria-selected={tab === "bin"}>
              Bin
            </Nav.Link>
          </Nav.Item>
        </Nav>
      </ConditionalRender>

      <ConditionalRender condition={tab === "all"}>
        <div className="ft_box people_filters d-flex flex-wrap gap-2 align-items-end">
          <Form.Group className="filter_search">
            <Form.Label htmlFor="people_search" className="small">
              Search
            </Form.Label>
            <Form.Control
              id="people_search"
              type="search"
              placeholder="Name, nickname or birth place"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Form.Group>
          <StandardSelect
            label="Show"
            name="circle"
            value={query.circle}
            options={CIRCLE_OPTIONS}
            onChange={setFilter("circle")}
            placeholder="Everyone"
            className="filter_select"
          />
          <StandardSelect
            label="Status"
            name="living"
            value={query.living}
            options={LIVING_OPTIONS}
            onChange={setFilter("living")}
            placeholder="Everyone"
            className="filter_select"
          />
          <ConditionalRender condition={tree?.myPerson}>
            <StandardSelect
              label="Branch"
              name="branch"
              value={query.branch}
              options={BRANCH_OPTIONS}
              onChange={setFilter("branch")}
              placeholder="All branches"
              className="filter_select"
            />
          </ConditionalRender>
          <StandardSelect
            label="Generation"
            name="generation"
            value={query.generation}
            options={filters.generations.map((g) => ({
              value: String(g),
              label: `Generation ${g}`,
            }))}
            onChange={setFilter("generation")}
            placeholder="All"
            className="filter_select"
          />
          <ConditionalRender condition={filters.gotras.length}>
            <StandardSelect
              label="Gotra"
              name="gotra"
              value={query.gotra}
              options={filters.gotras.map((g) => ({ value: g, label: g }))}
              onChange={setFilter("gotra")}
              placeholder="All"
              className="filter_select"
            />
          </ConditionalRender>
          <StandardSelect
            label="Missing"
            name="missing"
            value={query.missing}
            options={MISSING_OPTIONS}
            onChange={setFilter("missing")}
            placeholder="—"
            className="filter_select"
          />
          <Form.Check
            id="filter_unconnected"
            className="mb-2"
            type="switch"
            label="Not linked"
            checked={query.unconnected === "true"}
            onChange={(e) =>
              setFilter("unconnected")(e.target.checked ? "true" : "")
            }
          />
          <StandardSelect
            label="Sort"
            name="sortBy"
            value={query.sortBy}
            options={SORT_OPTIONS}
            onChange={setFilter("sortBy")}
            className="filter_select ms-auto"
          />
          <ConditionalRender condition={filtered}>
            <button
              type="button"
              className="btn btn-link mb-1"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          </ConditionalRender>
        </div>

        <div className="ft_box mt-3 p-0 overflow-hidden">
          <ConditionalRender condition={isLoading}>
            <CustomLoader label="Loading people…" />
          </ConditionalRender>
          <ConditionalRender condition={!isLoading && !rows.length}>
            <div className="text-center py-5 text-muted">
              {filtered
                ? "No one matches these filters."
                : "No people yet. Add the first person to your tree."}
            </div>
          </ConditionalRender>
          <ConditionalRender condition={!isLoading && rows.length}>
            <table className="table people_table mb-0 align-middle">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Relation to you</th>
                  <th scope="col">Years</th>
                  <th scope="col">Birth place</th>
                  <th scope="col">Gen.</th>
                  <th scope="col">Profile</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r._id}
                    className={r.nameUnknown ? "name_unknown_row" : undefined}
                    data-testid={r.nameUnknown ? "row-name-unknown" : undefined}
                  >
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <span
                          className="person_avatar row_avatar"
                          aria-hidden="true"
                        >
                          {r.initials || "?"}
                        </span>
                        <Link
                          to={buildUrl(PERSON_PROFILE, { personId: r._id })}
                          className="fw-semibold"
                        >
                          {r.name}
                        </Link>
                        <ConditionalRender condition={r.unconnected}>
                          <span className="ft_badge amber">Not linked</span>
                        </ConditionalRender>
                        <ConditionalRender condition={r.nameUnknown}>
                          <span className="ft_badge red">Name not known</span>
                        </ConditionalRender>
                        <ConditionalRender condition={r.isFamilyFriend}>
                          <span className="ft_badge muted">Family friend</span>
                        </ConditionalRender>
                        <ConditionalRender condition={r.isPlaceholder}>
                          <span className="ft_badge muted">Placeholder</span>
                        </ConditionalRender>
                      </div>
                    </td>
                    <td>
                      {r.relationToMe &&
                      r.relationToMe !== "Not related in this tree" ? (
                        r.relationToMe
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td>{r.years || <span className="text-muted">—</span>}</td>
                    <td>
                      {r.birthPlace || <span className="text-muted">—</span>}
                    </td>
                    <td>
                      {r.generation ?? <span className="text-muted">—</span>}
                    </td>
                    <td>
                      <div
                        className="completeness_bar"
                        role="progressbar"
                        aria-valuenow={r.completeness}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${r.name} profile ${r.completeness}% complete`}
                      >
                        <div style={{ width: `${r.completeness}%` }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ConditionalRender>
        </div>

        <ConditionalRender condition={totalPages > 1}>
          <nav
            className="d-flex align-items-center gap-2 mt-3"
            aria-label="Pages"
          >
            <StandardButton
              label="Previous"
              variant="outline-secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            />
            <span className="small text-muted">
              Page {page} of {totalPages}
            </span>
            <StandardButton
              label="Next"
              variant="outline-secondary"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            />
          </nav>
        </ConditionalRender>
      </ConditionalRender>

      <ConditionalRender condition={tab === "bin"}>
        <div className="ft_box">
          <p className="text-muted small">
            People you delete stay here for 30 days. Restoring brings back their
            links to people who are still in the tree.
          </p>
          <ConditionalRender condition={isLoading}>
            <CustomLoader label="Loading bin…" />
          </ConditionalRender>
          <ConditionalRender condition={!isLoading && !bin.length}>
            <div className="text-muted py-3">The bin is empty.</div>
          </ConditionalRender>
          <ul className="list-unstyled mb-0">
            {bin.map((p) => (
              <li
                key={p._id}
                className="d-flex align-items-center gap-3 py-2 border-bottom"
              >
                <div>
                  <div className="fw-semibold">{p.name}</div>
                  <div className="small text-muted">
                    {p.years ? `${p.years} · ` : ""}Deleted{" "}
                    {moment(p.deletedAt).fromNow()} · {p.daysLeft} days left
                  </div>
                </div>
                <StandardButton
                  label="Restore"
                  variant="outline-secondary"
                  className="ms-auto"
                  isLoading={restoring === p._id}
                  onClick={() => restore(p._id)}
                  ariaLabel={`Restore ${p.name}`}
                />
              </li>
            ))}
          </ul>
        </div>
      </ConditionalRender>
    </div>
  );
};

export default PeopleBoard;
