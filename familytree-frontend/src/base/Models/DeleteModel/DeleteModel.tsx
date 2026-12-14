import { ReactNode, useState } from "react";
import { Modal } from "react-bootstrap";
import StandardButton from "../../StandardButton/StandardButton";
import StandardInput from "../../StandardInput/StandardInput";
import { ConditionalRender } from "../../../utils/helpers";

interface Props {
  title: string;
  body: ReactNode;
  /** When set, the user must type this exact text before confirming. */
  confirmText?: string;
  confirmLabel?: string;
  isLoading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Confirmation dialog for destructive actions. Always conditionally rendered by the parent. */
const DeleteModel = ({ title, body, confirmText, confirmLabel = "Delete", isLoading, onConfirm, onClose }: Props) => {
  const [typed, setTyped] = useState("");
  const blocked = !!confirmText && typed.trim() !== confirmText;
  return (
    <Modal show onHide={onClose} centered aria-labelledby="delete_model_title">
      <Modal.Header closeButton>
        <Modal.Title id="delete_model_title" className="h5">
          {title}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className="mb-3">{body}</div>
        <ConditionalRender condition={confirmText}>
          <StandardInput
            label={`Type "${confirmText}" to confirm`}
            name="confirm_text"
            value={typed}
            onChange={setTyped}
            autoFocus
          />
        </ConditionalRender>
      </Modal.Body>
      <Modal.Footer>
        <StandardButton label="Cancel" variant="outline-secondary" onClick={onClose} />
        <StandardButton label={confirmLabel} variant="danger" disabled={blocked} isLoading={isLoading} onClick={onConfirm} />
      </Modal.Footer>
    </Modal>
  );
};

export default DeleteModel;
