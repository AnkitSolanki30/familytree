import { FormEvent, useState } from "react";
import { Form } from "react-bootstrap";
import StandardButton from "../../../base/StandardButton/StandardButton";
import StandardInput from "../../../base/StandardInput/StandardInput";
import { successNotification } from "../../../base/Notifications/Notifications";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { create__Feature__, update__Feature__ } from "../../../redux/UserModule/__Feature__/__Feature__Actions";
import { I__Feature__ } from "../../../redux/UserModule/__Feature__/__Feature__Interface";
import { validationFunctions } from "../../../utils/validationsUtils";
import { __Feature__Validations } from "../../../utils/validations/__Feature__Validations";

interface Props {
  item?: I__Feature__ | null;
  onSaved: () => void;
  onCancel: () => void;
}

const __Feature__Form = ({ item, onSaved, onCancel }: Props) => {
  const dispatch = useAppDispatch();
  const [name, setName] = useState(item?.name || "");
  const [description, setDescription] = useState(item?.description || "");
  const [showError, setShowError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const apiData = { name, description };
    if (!validationFunctions.checkFormValidity(apiData, __Feature__Validations)) {
      setShowError(true);
      return;
    }
    setIsLoading(true);
    try {
      const response: any = item
        ? await dispatch(update__Feature__(item._id, apiData))
        : await dispatch(create__Feature__(apiData));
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
    <Form autoComplete="off" onSubmit={handleSubmit} className="ft_box d-flex flex-column gap-3">
      <StandardInput
        label="Name"
        value={name}
        onChange={setName}
        showError={showError}
        validations={__Feature__Validations.name}
      />
      <StandardInput
        label="Description"
        value={description}
        onChange={setDescription}
        showError={showError}
        validations={__Feature__Validations.description}
      />
      <div className="d-flex gap-2 justify-content-end">
        <StandardButton label="Cancel" variant="outline-secondary" onClick={onCancel} />
        <StandardButton label="Save" type="submit" isLoading={isLoading} />
      </div>
    </Form>
  );
};

export default __Feature__Form;
