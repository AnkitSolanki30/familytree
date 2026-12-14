import { useCallback, useEffect, useState } from "react";
import { Dropdown, Nav } from "react-bootstrap";
import { useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import moment from "moment";
import CustomLoader from "../../../base/Loader/CustomLoader";
import DeleteModel from "../../../base/Models/DeleteModel/DeleteModel";
import LifeEventModel from "../../../base/Models/LifeEventModel/LifeEventModel";
import LinkPersonModel from "../../../base/Models/LinkPersonModel/LinkPersonModel";
import ReorderChildrenModel from "../../../base/Models/ReorderChildrenModel/ReorderChildrenModel";
import { successNotification } from "../../../base/Notifications/Notifications";
import {
  PEOPLE_BOARD,
  PERSON_FORM_ADD,
  PERSON_FORM_EDIT,
  PERSON_PROFILE,
  TREE_VIEW,
  buildUrl,
} from "../../../constants/RouteUrls";
import {
  PEOPLE_CREATE,
  PEOPLE_DELETE,
  PEOPLE_EDIT,
} from "../../../constants/RolesPermission";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { listActivity } from "../../../redux/UserModule/Activity/ActivityActions";
import {
  deleteLifeEvent,
  deletePerson,
  getPerson,
} from "../../../redux/UserModule/People/PeopleActions";
import {
  unlinkFriends,
  unlinkParentChild,
  unlinkPartners,
  linkPartners,
} from "../../../redux/UserModule/Relationships/RelationshipsActions";
import { ConditionalRender } from "../../../utils/helpers";
import {
  formatPartialDate,
  RELATION_OPTIONS,
} from "../../../utils/personUtils";
import "./Person.scss";

type Tab = "overview" | "details" | "history";

const STATUS_LABEL: Record<string, string> = {
  married: "Married",
  partner: "Partner",
  engaged: "Engaged",
  divorced: "Divorced",
  separated: "Separated",
  widowed: "Widowed",
};

const addUrl = (personId: string, relation: string) =>
  `${PERSON_FORM_ADD}?relativeOf=${personId}&relation=${relation}`;

/** Person profile: header, timeline, family, details and change history. Page: /app/people/:personId */
const PersonProfile = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { personId = "" } = useParams();
  const permissions: string[] = useSelector(
    (state: any) => state.common.permissions || [],
  );
  const canEdit = permissions.includes(PEOPLE_EDIT);
  const canCreate = permissions.includes(PEOPLE_CREATE);
  const canDelete = permissions.includes(PEOPLE_DELETE);

  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const [history, setHistory] = useState<any[]>([]);
  const [showDelete, setShowDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [eventModel, setEventModel] = useState<{ event?: any } | null>(null);
  const [showLink, setShowLink] = useState(false);
  /** Parent whose children are being put in order ("Change order"). */
  const [reorderFor, setReorderFor] = useState<string | null>(null);
  const [unlink, setUnlink] = useState<{
    kind: "parentChild" | "partnership" | "friendship";
    id: string;
    label: string;
  } | null>(null);
  const [deleteEvent, setDeleteEvent] = useState<any>(null);

  const load = useCallback(async () => {
    try {
      const response: any = await dispatch(getPerson(personId));
      setData(response?.data?.data);
      setNotFound(false);
    } catch (error: any) {
      if (error?.response?.status === 404) setNotFound(true);
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  }, [dispatch, personId]);

  useEffect(() => {
    setIsLoading(true);
    setTab("overview");
    load();
  }, [load]);

  useEffect(() => {
    if (tab !== "history") return;
    const run = async () => {
      try {
        const response: any = await dispatch(
          listActivity({ entityType: "person", entityId: personId, limit: 50 }),
        );
        setHistory(response?.data?.data || []);
      } catch (error) {
        console.error("catch error", error);
      }
    };
    run();
  }, [tab, personId, dispatch]);

  const confirmDelete = async () => {
    setIsDeleting(true);
    try {
      const response: any = await dispatch(deletePerson(personId));
      if (response?.status === 200) {
        successNotification(response?.data?.msg);
        navigate(PEOPLE_BOARD);
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsDeleting(false);
    }
  };

  const linkAsSpouse = async (otherId: string) => {
    try {
      const response: any = await dispatch(
        linkPartners({
          personAId: personId,
          personBId: otherId,
          status: "married",
        }),
      );
      if (response?.status === 201) {
        successNotification(response?.data?.msg);
        load();
      }
    } catch (error) {
      console.error("catch error", error);
    }
  };

  const confirmUnlink = async () => {
    if (!unlink) return;
    try {
      const response: any =
        unlink.kind === "parentChild"
          ? await dispatch(unlinkParentChild(unlink.id))
          : unlink.kind === "friendship"
            ? await dispatch(unlinkFriends(unlink.id))
            : await dispatch(unlinkPartners(unlink.id));
      if (response?.status === 200) {
        successNotification(response?.data?.msg);
        setUnlink(null);
        load();
      }
    } catch (error) {
      console.error("catch error", error);
    }
  };

  const confirmDeleteEvent = async () => {
    try {
      const response: any = await dispatch(deleteLifeEvent(deleteEvent._id));
      if (response?.status === 200) {
        successNotification(response?.data?.msg);
        setDeleteEvent(null);
        load();
      }
    } catch (error) {
      console.error("catch error", error);
    }
  };

  if (isLoading) return <CustomLoader label="Loading profile…" />;
  if (notFound || !data) {
    return (
      <div id="person_profile_screen" className="ft_box text-center py-5">
        <h1 className="h4">Person not found</h1>
        <p className="text-muted">
          They may have been deleted or belong to another family tree.
        </p>
        <Link to={PEOPLE_BOARD}>Back to people</Link>
      </div>
    );
  }

  const {
    person,
    family,
    timeline,
    counts,
    age,
    relationToMe,
    generation,
    completeness,
    lastEdited,
    lifeEvents,
  } = data;
  const familyLinks =
    family.parents.length + family.partners.length + family.children.length;
  const friends = family.friends || [];
  const linkCount = familyLinks + friends.length;
  const isFriend = !!person.isFamilyFriend;
  const unconnected = familyLinks === 0 && !isFriend;
  // A family friend with no family links is listed beside the tree, not drawn in it.
  const inTree = familyLinks > 0 || !isFriend;
  const ageText = age
    ? `${age.approximate ? "about " : ""}${age.years} years${age.atDeath ? " at death" : ""}`
    : "";

  const FamilyRow = ({
    p,
    linkKind,
    linkId,
    extra,
  }: {
    p: any;
    linkKind?: "parentChild" | "partnership" | "friendship";
    linkId?: string;
    extra?: string;
  }) => (
    <li className="family_row d-flex align-items-center gap-2">
      <span className="person_avatar small_avatar" aria-hidden="true">
        {p.initials || "?"}
      </span>
      <Link
        to={buildUrl(PERSON_PROFILE, { personId: p._id })}
        className="fw-semibold"
      >
        {p.name}
      </Link>
      <span className="small text-muted">
        {[p.years, extra].filter(Boolean).join(" · ")}
      </span>
      <ConditionalRender condition={p.relationToMe && p.relationToMe !== "You"}>
        <span className="ft_badge muted ms-1">{p.relationToMe}</span>
      </ConditionalRender>
      <ConditionalRender condition={canEdit && linkKind && linkId}>
        <button
          type="button"
          className="btn btn-link btn-sm ms-auto text-muted"
          aria-label={`Remove link to ${p.name}`}
          onClick={() =>
            setUnlink({ kind: linkKind!, id: linkId!, label: p.name })
          }
        >
          Unlink
        </button>
      </ConditionalRender>
    </li>
  );

  const FamilyGroup = ({
    title,
    children,
    add,
    reorder,
  }: {
    title: string;
    children: any;
    add?: Array<{ relation: string; label: string }>;
    reorder?: () => void;
  }) => (
    <div className="family_group">
      <div className="d-flex align-items-center">
        <h3 className="h6 mb-1">{title}</h3>
        <ConditionalRender condition={canEdit && reorder}>
          <button
            type="button"
            className="btn btn-link btn-sm py-0 ms-2"
            onClick={reorder}
            aria-label={`Change order of ${title.toLowerCase().replace(/ \(\d+\)$/, "")}`}
          >
            Change order
          </button>
        </ConditionalRender>
        <ConditionalRender condition={canCreate && add?.length}>
          <div className="ms-auto d-flex gap-2">
            {add?.map((a) => (
              <Link
                key={a.relation}
                to={addUrl(personId, a.relation)}
                className="small"
              >
                + {a.label}
              </Link>
            ))}
          </div>
        </ConditionalRender>
      </div>
      {children}
    </div>
  );

  const missingParents = [
    !family.parents.some((p: any) => p.gender === "male") && {
      relation: "father",
      label: "Father",
    },
    !family.parents.some((p: any) => p.gender === "female") && {
      relation: "mother",
      label: "Mother",
    },
  ].filter(Boolean) as Array<{ relation: string; label: string }>;

  return (
    <div id="person_profile_screen">
      <div className="ft_box profile_header d-flex align-items-center gap-3 flex-wrap">
        <span className="person_avatar lg" aria-hidden="true">
          {person.initials}
        </span>
        <div className="me-auto">
          <h1 className="h3 mb-1" data-testid="profile-name">
            {person.name}
            <ConditionalRender condition={person.regionalName}>
              <span className="text-muted fw-normal ms-2 h5">
                {person.regionalName}
              </span>
            </ConditionalRender>
          </h1>
          <div className="d-flex flex-wrap gap-2 align-items-center">
            <ConditionalRender condition={relationToMe}>
              <span className="ft_badge" data-testid="profile-relation">
                {data.isMe
                  ? "You"
                  : `Your ${String(relationToMe || "").toLowerCase()}`}
              </span>
            </ConditionalRender>
            <span className="small text-muted">
              {person.years || "Dates not known"}
            </span>
            <ConditionalRender condition={ageText}>
              <span className="small text-muted">· {ageText}</span>
            </ConditionalRender>
            <span className={`ft_badge ${person.isLiving ? "" : "muted"}`}>
              {person.isLiving ? "Living" : "Deceased"}
            </span>
            <span className="small text-muted">· Generation {generation}</span>
            <ConditionalRender condition={unconnected}>
              <span className="ft_badge amber">Not linked to anyone yet</span>
            </ConditionalRender>
            <ConditionalRender condition={person.nameUnknown}>
              <span className="ft_badge red" data-testid="profile-name-unknown">
                Name not known
              </span>
            </ConditionalRender>
            <ConditionalRender condition={isFriend}>
              <span
                className="ft_badge muted"
                data-testid="profile-friend-badge"
              >
                Family friend
              </span>
            </ConditionalRender>
          </div>
        </div>
        <div className="d-flex gap-2 align-items-center">
          <ConditionalRender condition={inTree}>
            <Link
              to={`${TREE_VIEW}?focus=${personId}`}
              className="btn btn-outline-secondary"
            >
              View in tree
            </Link>
          </ConditionalRender>
          <ConditionalRender condition={canEdit}>
            <Link
              to={buildUrl(PERSON_FORM_EDIT, { personId })}
              className="btn btn-primary"
            >
              Edit
            </Link>
          </ConditionalRender>
          <ConditionalRender condition={canCreate || canEdit || canDelete}>
            <Dropdown align="end">
              <Dropdown.Toggle
                variant="light"
                id="profile_more"
                aria-label="More actions"
              >
                More
              </Dropdown.Toggle>
              <Dropdown.Menu>
                <ConditionalRender condition={canCreate}>
                  <Dropdown.Header>Add a relative</Dropdown.Header>
                  {RELATION_OPTIONS.map((r) => (
                    <Dropdown.Item
                      key={r.value}
                      as={Link}
                      to={addUrl(personId, r.value)}
                    >
                      {r.label}
                    </Dropdown.Item>
                  ))}
                  <Dropdown.Divider />
                </ConditionalRender>
                <ConditionalRender condition={canEdit}>
                  <Dropdown.Item onClick={() => setShowLink(true)}>
                    Link to someone in the tree
                  </Dropdown.Item>
                  <Dropdown.Item onClick={() => setEventModel({})}>
                    Add life event
                  </Dropdown.Item>
                </ConditionalRender>
                <ConditionalRender condition={canDelete}>
                  <Dropdown.Divider />
                  <Dropdown.Item
                    className="text-danger"
                    onClick={() => setShowDelete(true)}
                  >
                    Delete person
                  </Dropdown.Item>
                </ConditionalRender>
              </Dropdown.Menu>
            </Dropdown>
          </ConditionalRender>
        </div>
      </div>

      <Nav
        variant="tabs"
        className="mt-3"
        activeKey={tab}
        onSelect={(k) => setTab((k as Tab) || "overview")}
        role="tablist"
      >
        <Nav.Item>
          <Nav.Link
            eventKey="overview"
            role="tab"
            aria-selected={tab === "overview"}
          >
            Overview
          </Nav.Link>
        </Nav.Item>
        <Nav.Item>
          <Nav.Link
            eventKey="details"
            role="tab"
            aria-selected={tab === "details"}
          >
            Details
          </Nav.Link>
        </Nav.Item>
        <Nav.Item>
          <Nav.Link
            eventKey="history"
            role="tab"
            aria-selected={tab === "history"}
          >
            History
          </Nav.Link>
        </Nav.Item>
      </Nav>

      <ConditionalRender condition={tab === "overview"}>
        <div className="row g-3 mt-1">
          <div className="col-lg-7">
            <div className="ft_box h-100">
              <div className="d-flex align-items-center mb-2">
                <h2 className="h5 mb-0">Timeline</h2>
                <ConditionalRender condition={canEdit}>
                  <button
                    type="button"
                    className="btn btn-link btn-sm ms-auto"
                    onClick={() => setEventModel({})}
                  >
                    + Add life event
                  </button>
                </ConditionalRender>
              </div>
              <ConditionalRender condition={!timeline.length}>
                <p className="text-muted mb-0">
                  No dates yet. Add a birth date or a life event to start the
                  timeline.
                </p>
              </ConditionalRender>
              <ol
                className="timeline list-unstyled mb-0"
                data-testid="profile-timeline"
              >
                {timeline.map((t: any, i: number) => {
                  const event =
                    t.kind === "lifeEvent"
                      ? lifeEvents.find((e: any) => e._id === t.refId)
                      : null;
                  return (
                    <li key={i} className={`timeline_item ${t.kind}`}>
                      <div className="timeline_date small text-muted">
                        {t.dateText || "Date unknown"}
                      </div>
                      <div className="fw-semibold">{t.title}</div>
                      <ConditionalRender condition={t.place}>
                        <div className="small text-muted">{t.place}</div>
                      </ConditionalRender>
                      <ConditionalRender condition={t.description}>
                        <div className="small">{t.description}</div>
                      </ConditionalRender>
                      <ConditionalRender condition={canEdit && event}>
                        <div className="small">
                          <button
                            type="button"
                            className="btn btn-link btn-sm p-0 me-3"
                            onClick={() => setEventModel({ event })}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-link btn-sm p-0 text-danger"
                            onClick={() => setDeleteEvent(event)}
                          >
                            Delete
                          </button>
                        </div>
                      </ConditionalRender>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
          <div className="col-lg-5 d-flex flex-column gap-3">
            <div className="ft_box">
              <h2 className="h5">Family</h2>
              <ConditionalRender condition={unconnected && canEdit}>
                <div className="alert alert-light border small">
                  {person.firstName} isn't linked to anyone.{" "}
                  <button
                    type="button"
                    className="btn btn-link btn-sm p-0 align-baseline"
                    onClick={() => setShowLink(true)}
                  >
                    Link to someone
                  </button>
                </div>
              </ConditionalRender>
              <FamilyGroup title="Parents" add={missingParents}>
                <ul className="list-unstyled mb-2">
                  {family.parents.map((p: any) => (
                    <FamilyRow
                      key={p._id}
                      p={p}
                      linkKind="parentChild"
                      linkId={p.linkId}
                      extra={p.type !== "biological" ? p.type : ""}
                    />
                  ))}
                </ul>
              </FamilyGroup>
              <FamilyGroup
                title="Spouses & partners"
                add={[{ relation: "spouse", label: "Spouse" }]}
              >
                <ul className="list-unstyled mb-2">
                  {family.partners.map((p: any) => (
                    <FamilyRow
                      key={p._id}
                      p={p}
                      linkKind="partnership"
                      linkId={p.partnershipId}
                      extra={[
                        STATUS_LABEL[p.status],
                        p.start?.date
                          ? `since ${formatPartialDate(p.start.date)}`
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    />
                  ))}
                </ul>
                <ConditionalRender condition={family.coParents?.length}>
                  <ul
                    className="list-unstyled mb-2"
                    data-testid="profile-coparents"
                  >
                    {(family.coParents || []).map((p: any) => (
                      <li
                        key={p._id}
                        className="family_row d-flex align-items-center gap-2"
                      >
                        <Link
                          to={buildUrl(PERSON_PROFILE, { personId: p._id })}
                          className="fw-semibold"
                        >
                          {p.name}
                        </Link>
                        <span className="small text-muted">
                          parent of {p.sharedChildren} of the children · not
                          linked as spouse
                        </span>
                        <ConditionalRender condition={canEdit}>
                          <button
                            type="button"
                            className="btn btn-link btn-sm ms-auto"
                            onClick={() => linkAsSpouse(p._id)}
                          >
                            Link as spouse
                          </button>
                        </ConditionalRender>
                      </li>
                    ))}
                  </ul>
                </ConditionalRender>
              </FamilyGroup>
              <FamilyGroup
                title={`Children (${counts.children})`}
                add={[
                  { relation: "son", label: "Son" },
                  { relation: "daughter", label: "Daughter" },
                ]}
                reorder={
                  family.children.length > 1
                    ? () => setReorderFor(personId)
                    : undefined
                }
              >
                <ul className="list-unstyled mb-2">
                  {family.children.map((p: any) => (
                    <FamilyRow
                      key={p._id}
                      p={p}
                      linkKind="parentChild"
                      linkId={p.linkId}
                      extra={p.type !== "biological" ? p.type : ""}
                    />
                  ))}
                </ul>
              </FamilyGroup>
              <FamilyGroup
                title="Brothers & sisters"
                add={[
                  { relation: "brother", label: "Brother" },
                  { relation: "sister", label: "Sister" },
                ]}
                reorder={
                  family.siblings.length && family.parents.length
                    ? () => setReorderFor(family.parents[0]._id)
                    : undefined
                }
              >
                <ul className="list-unstyled mb-0">
                  {family.siblings.map((p: any) => (
                    <FamilyRow key={p._id} p={p} extra={p.half ? "half" : ""} />
                  ))}
                </ul>
              </FamilyGroup>
              <FamilyGroup
                title="Friends"
                add={[{ relation: "friend", label: "Friend" }]}
              >
                <ul
                  className="list-unstyled mb-0"
                  data-testid="profile-friends"
                >
                  {friends.map((p: any) => (
                    <FamilyRow
                      key={p._id}
                      p={p}
                      linkKind="friendship"
                      linkId={p.friendshipId}
                    />
                  ))}
                </ul>
              </FamilyGroup>
              <ConditionalRender condition={counts.grandchildren}>
                <div className="small text-muted mt-2">
                  {counts.grandchildren} grandchildren
                </div>
              </ConditionalRender>
            </div>
            <div className="ft_box">
              <div className="d-flex align-items-center gap-2">
                <span className="small fw-semibold">
                  Profile {completeness}% complete
                </span>
                <div
                  className="completeness_bar flex-grow-1"
                  role="progressbar"
                  aria-valuenow={completeness}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Profile completeness"
                >
                  <div style={{ width: `${completeness}%` }} />
                </div>
              </div>
              <ConditionalRender condition={data.warnings?.length}>
                <ul className="small mt-2 mb-0 text-warning-emphasis">
                  {data.warnings?.map((w: any) => (
                    <li key={w.message}>{w.message}</li>
                  ))}
                </ul>
              </ConditionalRender>
            </div>
          </div>
        </div>
      </ConditionalRender>

      <ConditionalRender condition={tab === "details"}>
        <div className="ft_box mt-3">
          <dl className="row mb-0 details_list">
            {[
              ["Full name", person.name],
              ["Nickname", person.nickname],
              ["Name in regional script", person.regionalName],
              ["Gender", person.gender],
              [
                "Born",
                [formatPartialDate(person.birth?.date), person.birth?.place]
                  .filter(Boolean)
                  .join(", "),
              ],
              [
                "Died",
                person.isLiving
                  ? ""
                  : [formatPartialDate(person.death?.date), person.death?.place]
                      .filter(Boolean)
                      .join(", ") || "Date unknown",
              ],
              ["Final resting place", person.death?.finalRestPlace],
              ["Gotra", person.gotra],
              ["Kuldevi / Kuldevta", person.kuldevi],
              ["Native place", person.nativePlace],
              ["Community", person.community],
              ["Religion", person.religion],
              ["Occupation", person.occupation],
              ["Phone", person.phone],
              ["Email", person.email],
              ["Notes", person.notes],
            ]
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div className="col-md-6 d-flex gap-3 py-1" key={k}>
                  <dt className="text-muted fw-normal detail_label">{k}</dt>
                  <dd className="mb-0 text-capitalize-first">{v}</dd>
                </div>
              ))}
          </dl>
          <div className="small text-muted mt-3">
            Last edited {lastEdited?.by ? `by ${lastEdited.by} ` : ""}
            {lastEdited?.at ? moment(lastEdited.at).fromNow() : ""}
          </div>
        </div>
      </ConditionalRender>

      <ConditionalRender condition={tab === "history"}>
        <div className="ft_box mt-3">
          <ConditionalRender condition={!history.length}>
            <p className="text-muted mb-0">No changes recorded yet.</p>
          </ConditionalRender>
          <ul className="list-unstyled mb-0 history_list">
            {history.map((h) => (
              <li key={h._id} className="py-2 border-bottom">
                <div>
                  <span className="fw-semibold">
                    {h.actor?.name || "Someone"}
                  </span>{" "}
                  · {h.description}
                </div>
                <div className="small text-muted">
                  {moment(h.createdAt).format("D MMM YYYY, h:mm a")}
                </div>
                <ConditionalRender condition={h.changes?.length}>
                  <ul className="small mb-0 text-muted">
                    {h.changes?.map((c: any) => (
                      <li key={c.field}>
                        {c.field}: {String(c.from ?? "—")} →{" "}
                        {String(c.to ?? "—")}
                      </li>
                    ))}
                  </ul>
                </ConditionalRender>
              </li>
            ))}
          </ul>
        </div>
      </ConditionalRender>

      <ConditionalRender condition={showDelete}>
        <DeleteModel
          title={`Delete ${person.name}?`}
          body={
            <>
              <p>
                {person.name} will move to the bin
                {linkCount
                  ? ` with ${linkCount} relationship link${linkCount === 1 ? "" : "s"}`
                  : ""}
                {lifeEvents.length
                  ? ` and ${lifeEvents.length} life event${lifeEvents.length === 1 ? "" : "s"}`
                  : ""}
                .
              </p>
              <p className="mb-0 text-muted small">
                You can restore them from People → Bin within 30 days.
              </p>
            </>
          }
          isLoading={isDeleting}
          onConfirm={confirmDelete}
          onClose={() => setShowDelete(false)}
        />
      </ConditionalRender>
      <ConditionalRender condition={unlink}>
        <DeleteModel
          title="Remove this link?"
          body={
            <p className="mb-0">
              The link between {person.name} and {unlink?.label} will be
              removed. Both people stay in the tree.
            </p>
          }
          confirmLabel="Remove link"
          onConfirm={confirmUnlink}
          onClose={() => setUnlink(null)}
        />
      </ConditionalRender>
      <ConditionalRender condition={deleteEvent}>
        <DeleteModel
          title="Delete this life event?"
          body={
            <p className="mb-0">
              "{deleteEvent?.title || deleteEvent?.type}" will be deleted.
            </p>
          }
          onConfirm={confirmDeleteEvent}
          onClose={() => setDeleteEvent(null)}
        />
      </ConditionalRender>
      <ConditionalRender condition={eventModel}>
        <LifeEventModel
          personId={personId}
          event={eventModel?.event}
          onClose={() => setEventModel(null)}
          onSaved={() => {
            setEventModel(null);
            load();
          }}
        />
      </ConditionalRender>
      <ConditionalRender condition={reorderFor}>
        <ReorderChildrenModel
          parentId={reorderFor as string}
          onClose={() => setReorderFor(null)}
          onSaved={() => {
            setReorderFor(null);
            load();
          }}
        />
      </ConditionalRender>
      <ConditionalRender condition={showLink}>
        <LinkPersonModel
          person={{ _id: personId, name: person.name }}
          onClose={() => setShowLink(false)}
          onLinked={() => {
            setShowLink(false);
            load();
          }}
        />
      </ConditionalRender>
    </div>
  );
};

export default PersonProfile;
