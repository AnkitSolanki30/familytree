import { ReactNode, useId, useState } from "react";
import { Form, Modal } from "react-bootstrap";
import StandardButton from "../StandardButton/StandardButton";
import { ConditionalRender } from "../../utils/helpers";

interface Props {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  variant?: "primary" | "danger";
  /** Shows an optional text box (e.g. a reason) whose value is passed to onConfirm. */
  noteLabel?: string;
  noteMaxLength?: number;
  isLoading?: boolean;
  onConfirm: (note: string) => void;
  onClose: () => void;
}

/** Confirmation dialog for admin actions. Always conditionally rendered by the parent. */
const ConfirmModel = ({ title, body, confirmLabel, variant = "primary", noteLabel, noteMaxLength = 300, isLoading, onConfirm, onClose }: Props) => {
  const [note, setNote] = useState("");
  const noteId = useId();
  const titleId = useId();
  const tooLong = note.length > noteMaxLength;
  return (
    <Modal show onHide={onClose} centered aria-labelledby={titleId}>
      <Modal.Header closeButton>
        <Modal.Title id={titleId} className="h5">
          {title}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className="mb-3">{body}</div>
        <ConditionalRender condition={noteLabel}>
          <Form.Group controlId={noteId}>
            <Form.Label>{noteLabel}</Form.Label>
            <Form.Control as="textarea" rows={3} value={note} onChange={(e) => setNote(e.target.value)} isInvalid={tooLong} />
            <Form.Control.Feedback type="invalid">Keep it under {noteMaxLength} characters</Form.Control.Feedback>
          </Form.Group>
        </ConditionalRender>
      </Modal.Body>
      <Modal.Footer>
        <StandardButton label="Cancel" variant="outline-secondary" onClick={onClose} disabled={isLoading} />
        <StandardButton label={confirmLabel} variant={variant} onClick={() => onConfirm(note)} isLoading={isLoading} disabled={tooLong} />
      </Modal.Footer>
    </Modal>
  );
};

export default ConfirmModel;
