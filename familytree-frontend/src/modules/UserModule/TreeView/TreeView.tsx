import { useCallback, useEffect, useMemo, useState } from "react";
import { Dropdown, Form } from "react-bootstrap";
import { useSelector } from "react-redux";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import CustomLoader from "../../../base/Loader/CustomLoader";
import LinkPersonModel from "../../../base/Models/LinkPersonModel/LinkPersonModel";
import TreeCanvas, { TreeViewData } from "../../../base/TreeCanvas/TreeCanvas";
import {
  PERSON_FORM_ADD,
  PERSON_FORM_EDIT,
  PERSON_PROFILE,
  buildUrl,
} from "../../../constants/RouteUrls";
import { PEOPLE_CREATE, PEOPLE_EDIT } from "../../../constants/RolesPermission";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { searchPeople } from "../../../redux/UserModule/People/PeopleActions";
import { getTreeView } from "../../../redux/UserModule/TreeView/TreeViewActions";
import { setMyHomePerson } from "../../../redux/UserModule/Trees/TreesActions";
import { successNotification } from "../../../base/Notifications/Notifications";
import { ConditionalRender } from "../../../utils/helpers";
import { RELATION_OPTIONS } from "../../../utils/personUtils";
import "./TreeView.scss";

type Mode = "family" | "pedigree" | "descendants";
const MODES: Array<{ value: Mode; label: string }> = [
  { value: "family", label: "Family" },
  { value: "pedigree", label: "Ancestors" },
  { value: "descendants", label: "Descendants" },
];

/** The family tree: pan/zoom canvas, modes, focus search, side panel and the "not linked" tray. Page: /app/tree */
const TreeView = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const permissions: string[] = useSelector(
    (state: any) => state.common.permissions || [],
  );
  const tree = useSelector((state: any) => state.common.currentTree || null);
  const canCreate = permissions.includes(PEOPLE_CREATE);
  const canEdit = permissions.includes(PEOPLE_EDIT);

  const mode = (params.get("mode") as Mode) || "family";
  const focus = params.get("focus") || "";
  // Chosen in the list; when not chosen the server shows every generation the tree has.
  const asked = Number(params.get("generations")) || null;

  const [data, setData] = useState<TreeViewData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [fitSignal, setFitSignal] = useState(0);
  const [zoomSignal, setZoomSignal] = useState<
    { step: number; at: number } | undefined
  >();
  const [find, setFind] = useState("");
  const [found, setFound] = useState<any[]>([]);
  const [linking, setLinking] = useState<{ _id: string; name: string } | null>(
    null,
  );

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const response: any = await dispatch(
        getTreeView({ mode, ...(asked ? { generations: asked } : {}), ...(focus ? { focus } : {}) }),
      );
      const d: TreeViewData = response?.data?.data;
      setData(d);
      setSelected((s) =>
        s && d?.nodes.some((n) => n._id === s) ? s : (d?.focusId ?? null),
      );
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  }, [dispatch, mode, focus, asked]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const text = find.trim();
    if (!text) {
      setFound([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const response: any = await dispatch(searchPeople(text));
        setFound(response?.data?.data || []);
      } catch (error) {
        console.error("catch error", error);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [find, dispatch]);

  const update = (changes: Record<string, string | number | null>) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) =>
      v === null || v === "" ? next.delete(k) : next.set(k, String(v)),
    );
    setParams(next, { replace: false });
  };

  const focusOn = (id: string) => {
    setSelected(id);
    setFind("");
    setFound([]);
    update({ focus: id });
  };

  const makeHome = async (id: string) => {
    try {
      const response: any = await dispatch(setMyHomePerson(id));
      if (response?.status === 200) {
        successNotification("The tree will open centred on this person.");
        focusOn(id);
      }
    } catch (error) {
      console.error("catch error", error);
    }
  };

  // The list goes from 2 to the number of generations in the tree.
  const totalGenerations = Math.max(data?.totalGenerations || 0, 2);
  const shownGenerations = data?.generations || asked || totalGenerations;
  const generationOptions = Array.from({ length: Math.max(totalGenerations, shownGenerations) - 1 }, (_, i) => i + 2);

  const node = useMemo(
    () => data?.nodes.find((n) => n._id === selected) || null,
    [data, selected],
  );
  const addUrl = (relation: string) =>
    `${PERSON_FORM_ADD}?relativeOf=${selected}&relation=${relation}`;

  if (isLoading && !data)
    return <CustomLoader label="Drawing your family tree…" />;

  // Family friends are never drawn, so a tree of only friends is still "empty".
  const empty = !data || data.nodes.length === 0;

  return (
    <div id="tree_view_screen">
      <div className="d-flex align-items-center flex-wrap gap-2 mb-3 tree_toolbar">
        <h1 className="h3 mb-0 me-3">{tree?.name || "Family tree"}</h1>
        <div className="btn-group" role="group" aria-label="View">
          {MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              className={`btn btn-sm ${mode === m.value ? "btn-primary" : "btn-outline-secondary"}`}
              aria-pressed={mode === m.value}
              onClick={() =>
                update({
                  mode: m.value === "family" ? null : m.value,
                  focus: selected || focus || null,
                })
              }
            >
              {m.label}
            </button>
          ))}
        </div>
        <Form.Select
          size="sm"
          className="w-auto"
          aria-label="Generations to show"
          value={shownGenerations}
          onChange={(e) =>
            update({
              // Picking the full number goes back to "all generations" (follows the tree as it grows).
              generations: Number(e.target.value) === totalGenerations ? null : e.target.value,
            })
          }
        >
          {generationOptions.map((g) => (
            <option key={g} value={g}>
              {g} generations{g === totalGenerations ? " (all)" : ""}
            </option>
          ))}
        </Form.Select>
        <div className="position-relative tree_find">
          <Form.Control
            size="sm"
            type="search"
            placeholder="Find a person"
            aria-label="Find a person in the tree"
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
          <ConditionalRender condition={found.length}>
            <ul
              className="find_list list-unstyled"
              role="listbox"
              aria-label="Matching people"
            >
              {found.map((f) => (
                <li key={f._id}>
                  <button type="button" onClick={() => focusOn(f._id)}>
                    <span className="fw-semibold">{f.name}</span>
                    <ConditionalRender condition={f.nameUnknown}>
                      <span className="ft_badge red ms-2">Name not known</span>
                    </ConditionalRender>
                    <span className="small text-muted ms-2">
                      {f.relationToMe &&
                      f.relationToMe !== "Not related in this tree"
                        ? f.relationToMe
                        : f.years}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </ConditionalRender>
        </div>
        <div className="ms-auto d-flex gap-1">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            aria-label="Zoom out"
            onClick={() => setZoomSignal({ step: -1, at: Date.now() })}
          >
            −
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            aria-label="Zoom in"
            onClick={() => setZoomSignal({ step: 1, at: Date.now() })}
          >
            +
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => setFitSignal((s) => s + 1)}
          >
            Fit
          </button>
          <ConditionalRender condition={canCreate}>
            <Link to={PERSON_FORM_ADD} className="btn btn-sm btn-primary ms-2">
              Add person
            </Link>
          </ConditionalRender>
        </div>
      </div>

      <ConditionalRender condition={empty}>
        <div className="ft_box text-center py-5">
          <h2 className="h4">Your tree is empty</h2>
          <p className="text-muted">
            Start with yourself, then add parents, a spouse and children.
          </p>
          <ConditionalRender condition={data?.friends?.length}>
            <p className="small text-muted">
              Family friends in this tree:{" "}
              {data?.friends?.map((f) => f.name).join(", ")}
            </p>
          </ConditionalRender>
          <ConditionalRender condition={canCreate}>
            <Link
              to={
                tree?.myPerson ? PERSON_FORM_ADD : `${PERSON_FORM_ADD}?isSelf=1`
              }
              className="btn btn-primary"
            >
              {tree?.myPerson ? "Add a person" : "Add yourself"}
            </Link>
          </ConditionalRender>
        </div>
      </ConditionalRender>

      <ConditionalRender condition={!empty && data}>
        <div className="tree_stage d-flex gap-3">
          <div className="flex-grow-1 position-relative">
            <TreeCanvas
              data={data as TreeViewData}
              selectedId={selected}
              onSelect={setSelected}
              onOpen={(id) =>
                navigate(buildUrl(PERSON_PROFILE, { personId: id }))
              }
              fitSignal={fitSignal}
              zoomSignal={zoomSignal}
              height="calc(100vh - 210px)"
              label={`${tree?.name || "Family"} tree. Use arrow keys to move around.`}
            />
            <ConditionalRender condition={isLoading}>
              <div className="tree_loading small text-muted">Updating…</div>
            </ConditionalRender>
          </div>

          <aside
            className="tree_side d-flex flex-column gap-3"
            aria-label="Selected person"
          >
            <ConditionalRender condition={node}>
              <div className="ft_box side_panel" data-testid="tree-side-panel">
                <div className="d-flex align-items-center gap-2">
                  <span className="person_avatar" aria-hidden="true">
                    {node?.initials}
                  </span>
                  <div>
                    <div className="fw-bold">{node?.name}</div>
                    <div className="small text-muted">
                      {node?.isSelf ? "You" : node?.years || "Dates not known"}
                    </div>
                    <ConditionalRender condition={node?.nameUnknown}>
                      <span
                        className="ft_badge red mt-1"
                        data-testid="side-name-unknown"
                      >
                        Name not known
                      </span>
                    </ConditionalRender>
                  </div>
                </div>
                <div className="d-flex flex-column gap-2 mt-3">
                  <Link
                    to={buildUrl(PERSON_PROFILE, { personId: node?._id || "" })}
                    className="btn btn-sm btn-primary"
                  >
                    Open profile
                  </Link>
                  <ConditionalRender
                    condition={node && node._id !== data?.focusId}
                  >
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => focusOn(node!._id)}
                    >
                      Centre tree on {node?.name.split(" ")[0]}
                    </button>
                  </ConditionalRender>
                  <ConditionalRender condition={node}>
                    <button
                      type="button"
                      className="btn btn-sm btn-link"
                      onClick={() => makeHome(node!._id)}
                    >
                      Open the tree here every time
                    </button>
                  </ConditionalRender>
                  <ConditionalRender condition={canCreate}>
                    <Dropdown>
                      <Dropdown.Toggle
                        size="sm"
                        variant="outline-secondary"
                        className="w-100"
                        id="tree_add_relative"
                      >
                        Add relative
                      </Dropdown.Toggle>
                      <Dropdown.Menu>
                        {RELATION_OPTIONS.map((r) => (
                          <Dropdown.Item
                            key={r.value}
                            as={Link}
                            to={addUrl(r.value)}
                          >
                            {r.label}
                          </Dropdown.Item>
                        ))}
                      </Dropdown.Menu>
                    </Dropdown>
                  </ConditionalRender>
                  <ConditionalRender condition={canEdit}>
                    <Link
                      to={buildUrl(PERSON_FORM_EDIT, {
                        personId: node?._id || "",
                      })}
                      className="btn btn-sm btn-link"
                    >
                      Edit details
                    </Link>
                  </ConditionalRender>
                </div>
              </div>
            </ConditionalRender>

            <ConditionalRender condition={data?.unconnected?.length}>
              <div
                className="ft_box unconnected_tray"
                data-testid="unconnected-tray"
              >
                <div className="fw-bold">
                  Not linked yet ({data?.unconnected.length})
                </div>
                <p className="small text-muted mb-2">
                  These people are in the tree but not connected to anyone.
                </p>
                <ul className="list-unstyled mb-0">
                  {data?.unconnected.map((u) => (
                    <li
                      key={u._id}
                      className={`d-flex align-items-center gap-2 py-1 ${u.nameUnknown ? "tray_name_unknown" : ""}`}
                      data-testid={
                        u.nameUnknown ? "tray-name-unknown" : undefined
                      }
                    >
                      <Link
                        to={buildUrl(PERSON_PROFILE, { personId: u._id })}
                        className="text-truncate"
                      >
                        {u.name}
                      </Link>
                      <ConditionalRender condition={canEdit}>
                        <button
                          type="button"
                          className="btn btn-link btn-sm ms-auto p-0"
                          onClick={() =>
                            setLinking({ _id: u._id, name: u.name })
                          }
                          aria-label={`Link ${u.name} to someone`}
                        >
                          Link
                        </button>
                      </ConditionalRender>
                    </li>
                  ))}
                </ul>
              </div>
            </ConditionalRender>

            <ConditionalRender condition={data?.friends?.length}>
              <div
                className="ft_box unconnected_tray"
                data-testid="friends-tray"
              >
                <div className="fw-bold">
                  Family friends ({data?.friends?.length})
                </div>
                <p className="small text-muted mb-2">
                  Close to the family, but not relatives.
                </p>
                <ul className="list-unstyled mb-0">
                  {data?.friends?.map((f) => (
                    <li
                      key={f._id}
                      className={`py-1 ${f.nameUnknown ? "tray_name_unknown" : ""}`}
                    >
                      <Link to={buildUrl(PERSON_PROFILE, { personId: f._id })}>
                        {f.name}
                      </Link>
                      <ConditionalRender condition={f.friendOf.length}>
                        <div className="small text-muted">
                          Friend of {f.friendOf.map((x) => x.name).join(", ")}
                        </div>
                      </ConditionalRender>
                    </li>
                  ))}
                </ul>
              </div>
            </ConditionalRender>
            <div className="small text-muted tree_legend">
              <div>
                <span className="legend_line" /> Biological
              </div>
              <div>
                <span className="legend_line dashed" /> Adopted · divorced
              </div>
              <div className="mt-1">
                Scroll or drag to move · Ctrl/⌘ + scroll to zoom · double-click a card to open
              </div>
            </div>
          </aside>
        </div>
      </ConditionalRender>

      <ConditionalRender condition={linking}>
        <LinkPersonModel
          person={linking as { _id: string; name: string }}
          onClose={() => setLinking(null)}
          onLinked={() => {
            setLinking(null);
            load();
          }}
        />
      </ConditionalRender>
    </div>
  );
};

export default TreeView;
