import { useEffect, useState } from "react";
import { Modal } from "react-bootstrap";
import CustomLoader from "../../Loader/CustomLoader";
import StandardButton from "../../StandardButton/StandardButton";
import { successNotification } from "../../Notifications/Notifications";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { getPerson, reorderChildren } from "../../../redux/UserModule/People/PeopleActions";
import { ConditionalRender } from "../../../utils/helpers";
import { canSwap, moveSibling } from "../../../utils/siblingOrder";

interface Props {
  /** The parent whose children are being ordered. */
  parentId: string;
  onClose: () => void;
  onSaved: () => void;
}

interface Row {
  _id: string;
  name: string;
  years: string;
  birthSort: number | null;
  order: number;
}

/**
 * "Change order" for a parent's children. Children with a birth date are always in birth order;
 * the ones without a date can be moved to the right place with the arrows.
 */
const ReorderChildrenModel = ({ parentId, onClose, onSaved }: Props) => {
  const dispatch = useAppDispatch();
  const [parentName, setParentName] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const response: any = await dispatch(getPerson(parentId));
        const data = response?.data?.data;
        setParentName(data?.person?.name || "");
        // The server already sends the children in their current order.
        setRows(
          (data?.family?.children || []).map((c: any, i: number) => ({ _id: c._id, name: c.name, years: c.years, birthSort: c.birthSort ?? null, order: i })),
        );
      } catch (error) {
        console.error("catch error", error);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [parentId, dispatch]);

  const save = async () => {
    setIsSaving(true);
    try {
      const response: any = await dispatch(reorderChildren(parentId, rows.map((r) => r._id)));
      if (response?.status === 200) {
        successNotification(response?.data?.msg);
        onSaved();
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsSaving(false);
    }
  };

  const hasUndated = rows.some((r) => r.birthSort === null);

  return (
    <Modal show onHide={onClose} centered aria-labelledby="reorder_title">
      <Modal.Header closeButton>
        <Modal.Title id="reorder_title" className="h5">
          Order of {parentName ? `${parentName}'s` : "the"} children
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <ConditionalRender condition={isLoading}>
          <CustomLoader label="Loading…" />
        </ConditionalRender>
        <ConditionalRender condition={!isLoading}>
          <p className="small text-muted">
            Children with a birth date are always shown oldest first.
            {hasUndated ? " Use the arrows to place the ones without a date." : " Add a birth year to everyone and they sort themselves."}
          </p>
          <ol className="list-unstyled mb-0 reorder_list" aria-label="Children in order">
            {rows.map((r, i) => (
              <li key={r._id} className="d-flex align-items-center gap-2 py-2 border-bottom">
                <span className="text-muted small reorder_num">{i + 1}.</span>
                <span className="fw-semibold">{r.name}</span>
                <span className="small text-muted">{r.years || "no birth date"}</span>
                <span className="ms-auto d-flex gap-1">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    aria-label={`Move ${r.name} up`}
                    disabled={!canSwap(rows, i, -1)}
                    onClick={() => setRows((all) => moveSibling(all, i, -1))}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    aria-label={`Move ${r.name} down`}
                    disabled={!canSwap(rows, i, 1)}
                    onClick={() => setRows((all) => moveSibling(all, i, 1))}
                  >
                    ↓
                  </button>
                </span>
              </li>
            ))}
          </ol>
        </ConditionalRender>
      </Modal.Body>
      <Modal.Footer>
        <StandardButton label="Cancel" variant="outline-secondary" onClick={onClose} />
        <StandardButton label="Save order" isLoading={isSaving} disabled={isLoading} onClick={save} />
      </Modal.Footer>
    </Modal>
  );
};

export default ReorderChildrenModel;
