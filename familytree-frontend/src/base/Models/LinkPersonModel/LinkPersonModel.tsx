import { useEffect, useState } from "react";
import { Modal } from "react-bootstrap";
import PersonPicker, { PickedPerson } from "../../PersonPicker/PersonPicker";
import StandardButton from "../../StandardButton/StandardButton";
import StandardRadioChips from "../../StandardRadioChips/StandardRadioChips";
import StandardSelect from "../../StandardSelect/StandardSelect";
import {
  infoNotification,
  successNotification,
} from "../../Notifications/Notifications";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { getPerson } from "../../../redux/UserModule/People/PeopleActions";
import {
  linkFriends,
  linkParentChild,
  linkPartners,
} from "../../../redux/UserModule/Relationships/RelationshipsActions";
import {
  LINK_TYPE_OPTIONS,
  PARTNERSHIP_STATUS_OPTIONS,
} from "../../../utils/personUtils";
import { ConditionalRender } from "../../../utils/helpers";

const LINK_AS = [
  { value: "parent", label: "Parent" },
  { value: "child", label: "Child" },
  { value: "spouse", label: "Spouse / partner" },
  { value: "friend", label: "Friend" },
];

interface Props {
  person: { _id: string; name: string };
  onClose: () => void;
  onLinked: () => void;
}

/** Link someone already in the tree to this person: as their parent, child or partner. */
const LinkPersonModel = ({ person, onClose, onLinked }: Props) => {
  const dispatch = useAppDispatch();
  const [other, setOther] = useState<PickedPerson | null>(null);
  const [as, setAs] = useState("parent");
  const [type, setType] = useState("biological");
  const [status, setStatus] = useState("married");
  const [showError, setShowError] = useState(false);
  /** Partners of the parent in this link; one of them is linked as the other parent (default: current spouse). */
  const [parentPartners, setParentPartners] = useState<
    Array<{ _id: string; name: string; status: string }>
  >([]);
  const [otherParent, setOtherParent] = useState("");

  const parentId =
    as === "parent" ? other?._id : as === "child" ? person._id : undefined;

  useEffect(() => {
    setParentPartners([]);
    setOtherParent("");
    if (!parentId) return;
    let cancelled = false;
    const load = async () => {
      try {
        const response: any = await dispatch(getPerson(parentId));
        if (cancelled) return;
        const family = response?.data?.data?.family || {};
        const exclude = as === "parent" ? person._id : other?._id;
        // Spouses/partners first, then people already parent of their other children.
        const partners = [
          ...(family.partners || []),
          ...(family.coParents || []).map((p: any) => ({
            ...p,
            status: "co-parent",
          })),
        ].filter((p: any) => p._id !== exclude);
        setParentPartners(partners);
        const current = partners.filter(
          (p: any) =>
            !["divorced", "separated", "co-parent"].includes(p.status),
        );
        const coParents = partners.filter((p: any) => p.status === "co-parent");
        setOtherParent(
          current.length === 1
            ? current[0]._id
            : !current.length && coParents.length === 1
              ? coParents[0]._id
              : "",
        );
      } catch (error) {
        console.error("catch error", error);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [parentId, as, other?._id, person._id, dispatch]);
  const [isLoading, setIsLoading] = useState(false);

  const save = async () => {
    if (!other) {
      setShowError(true);
      return;
    }
    setIsLoading(true);
    try {
      let response: any;
      if (as === "friend")
        response = await dispatch(
          linkFriends({ personAId: person._id, personBId: other._id }),
        );
      else if (as === "spouse")
        response = await dispatch(
          linkPartners({ personAId: person._id, personBId: other._id, status }),
        );
      else if (as === "parent")
        response = await dispatch(
          linkParentChild({
            parentId: other._id,
            childId: person._id,
            type,
            otherParentId: otherParent || null,
          }),
        );
      else
        response = await dispatch(
          linkParentChild({
            parentId: person._id,
            childId: other._id,
            type,
            otherParentId: otherParent || null,
          }),
        );
      if (response?.status === 201) {
        successNotification(response?.data?.msg);
        (response?.data?.warnings || []).forEach((w: any) =>
          infoNotification(w.message),
        );
        onLinked();
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal show onHide={onClose} centered aria-labelledby="link_person_title">
      <Modal.Header closeButton>
        <Modal.Title id="link_person_title" className="h5">
          Link {person.name} to someone
        </Modal.Title>
      </Modal.Header>
      <Modal.Body className="d-flex flex-column gap-3">
        <PersonPicker
          label="Person in this tree"
          value={other}
          onChange={setOther}
          exclude={person._id}
          error={showError && !other ? "Choose a person" : ""}
        />
        <StandardRadioChips
          label={`${other?.name || "They"} will be ${person.name}'s…`}
          name="link_as"
          value={as}
          options={LINK_AS}
          onChange={setAs}
        />
        <ConditionalRender condition={as === "parent" || as === "child"}>
          <StandardSelect
            label="Relationship type"
            name="link_type"
            value={type}
            options={LINK_TYPE_OPTIONS}
            onChange={setType}
          />
        </ConditionalRender>
        <ConditionalRender
          condition={
            (as === "parent" || as === "child") && parentPartners.length
          }
        >
          <StandardSelect
            label="Other parent"
            name="link_other_parent"
            value={otherParent}
            options={[
              ...parentPartners.map((p) => ({
                value: p._id,
                label: `${p.name}${["divorced", "separated", "co-parent"].includes(p.status) ? ` (${p.status === "co-parent" ? "parent of their children" : p.status})` : ""}`,
              })),
              { value: "", label: "No other parent" },
            ]}
            onChange={setOtherParent}
          />
          <ConditionalRender condition={otherParent}>
            <div className="small text-muted">
              {parentPartners.find((p) => p._id === otherParent)?.name} will
              also be linked as {as === "parent" ? person.name : other?.name}'s
              parent. You can unlink either parent later from the profile.
            </div>
          </ConditionalRender>
        </ConditionalRender>
        <ConditionalRender condition={as === "spouse"}>
          <StandardSelect
            label="Status"
            name="link_status"
            value={status}
            options={PARTNERSHIP_STATUS_OPTIONS}
            onChange={setStatus}
          />
        </ConditionalRender>
      </Modal.Body>
      <Modal.Footer>
        <StandardButton
          label="Cancel"
          variant="outline-secondary"
          onClick={onClose}
        />
        <StandardButton label="Link" isLoading={isLoading} onClick={save} />
      </Modal.Footer>
    </Modal>
  );
};

export default LinkPersonModel;
