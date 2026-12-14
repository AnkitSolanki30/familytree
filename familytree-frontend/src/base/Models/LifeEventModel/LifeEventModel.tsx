import { useState } from "react";
import { Modal } from "react-bootstrap";
import StandardButton from "../../StandardButton/StandardButton";
import StandardDateInput from "../../StandardDateInput/StandardDateInput";
import StandardInput from "../../StandardInput/StandardInput";
import StandardSelect from "../../StandardSelect/StandardSelect";
import StandardTextarea from "../../StandardTextarea/StandardTextarea";
import { successNotification } from "../../Notifications/Notifications";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { addLifeEvent, updateLifeEvent } from "../../../redux/UserModule/People/PeopleActions";
import { dateBodyToForm, dateFormError, dateFormToBody, LIFE_EVENT_OPTIONS } from "../../../utils/personUtils";
import { LifeEventValidations } from "../../../utils/validations/PersonValidations";
import { validationFunctions } from "../../../utils/validationsUtils";

interface Props {
  personId: string;
  /** An existing event to edit; omit to add. */
  event?: any;
  onClose: () => void;
  onSaved: () => void;
}

/** Add or edit a life event (education, job, move…). Always conditionally rendered by the parent. */
const LifeEventModel = ({ personId, event, onClose, onSaved }: Props) => {
  const dispatch = useAppDispatch();
  const [type, setType] = useState(event?.type || "");
  const [title, setTitle] = useState(event?.title || "");
  const [date, setDate] = useState(dateBodyToForm(event?.date));
  const [place, setPlace] = useState(event?.place || "");
  const [description, setDescription] = useState(event?.description || "");
  const [showError, setShowError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const dateError = dateFormError(date, "event date");

  const save = async () => {
    if (!validationFunctions.checkFormValidity({ type, title, place, description }, LifeEventValidations) || dateError) {
      setShowError(true);
      return;
    }
    setIsLoading(true);
    try {
      const body = { type, title: title.trim(), date: dateFormToBody(date), place: place.trim(), description };
      const response: any = event ? await dispatch(updateLifeEvent(event._id, body)) : await dispatch(addLifeEvent(personId, body));
      if (response?.status === 200 || response?.status === 201) {
        successNotification(response?.data?.msg);
        onSaved();
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal show onHide={onClose} centered size="lg" aria-labelledby="life_event_title">
      <Modal.Header closeButton>
        <Modal.Title id="life_event_title" className="h5">
          {event ? "Edit life event" : "Add life event"}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body className="d-flex flex-column gap-3">
        <div className="row g-3">
          <div className="col-md-5">
            <StandardSelect label="Type" name="event_type" value={type} options={LIFE_EVENT_OPTIONS} onChange={setType} placeholder="Choose…" showError={showError} validations={LifeEventValidations.type} />
          </div>
          <div className="col-md-7">
            <StandardInput label="Title" name="event_title" value={title} onChange={setTitle} placeholder="e.g. Graduated from Delhi University" showError={showError} validations={LifeEventValidations.title} />
          </div>
        </div>
        <StandardDateInput label="Date" name="event_date" value={date} onChange={setDate} error={showError ? dateError : ""} />
        <StandardInput label="Place" name="event_place" value={place} onChange={setPlace} showError={showError} validations={LifeEventValidations.place} />
        <StandardTextarea label="Description" name="event_description" value={description} onChange={setDescription} showError={showError} validations={LifeEventValidations.description} />
      </Modal.Body>
      <Modal.Footer>
        <StandardButton label="Cancel" variant="outline-secondary" onClick={onClose} />
        <StandardButton label="Save" isLoading={isLoading} onClick={save} />
      </Modal.Footer>
    </Modal>
  );
};

export default LifeEventModel;
