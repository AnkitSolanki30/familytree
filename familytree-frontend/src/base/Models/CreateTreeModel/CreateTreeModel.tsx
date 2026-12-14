import { FormEvent, useState } from "react";
import { Form, Modal } from "react-bootstrap";
import StandardButton from "../../StandardButton/StandardButton";
import StandardInput from "../../StandardInput/StandardInput";
import { successNotification } from "../../Notifications/Notifications";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { createTree } from "../../../redux/UserModule/Trees/TreesActions";
import { validationFunctions } from "../../../utils/validationsUtils";
import { TreeValidations } from "../../../utils/validations/TreeValidations";

interface Props {
  defaultName?: string;
  onCreated: (treeId: string) => void;
  onClose: () => void;
}

const CreateTreeModel = ({ defaultName = "", onCreated, onClose }: Props) => {
  const dispatch = useAppDispatch();
  const [name, setName] = useState(defaultName);
  const [description, setDescription] = useState("");
  const [showError, setShowError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const apiData = { name: name.trim(), description: description.trim() };
    if (!validationFunctions.checkFormValidity(apiData, TreeValidations)) {
      setShowError(true);
      return;
    }
    setIsLoading(true);
    try {
      const response: any = await dispatch(createTree(apiData));
      if (response?.status === 201) {
        successNotification(response?.data?.msg);
        onCreated(response.data.data._id);
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal show onHide={onClose} centered aria-labelledby="create_tree_title">
      <Form autoComplete="off" onSubmit={handleSubmit} noValidate>
        <Modal.Header closeButton>
          <Modal.Title id="create_tree_title" className="h5">
            New family tree
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="d-flex flex-column gap-3">
          <StandardInput
            label="Tree name"
            name="tree_name"
            placeholder="e.g. Sharma Parivar"
            value={name}
            onChange={setName}
            showError={showError}
            validations={TreeValidations.name}
            autoFocus
          />
          <StandardInput
            label="Description (optional)"
            name="tree_description"
            value={description}
            onChange={setDescription}
            showError={showError}
            validations={TreeValidations.description}
          />
        </Modal.Body>
        <Modal.Footer>
          <StandardButton label="Cancel" variant="outline-secondary" onClick={onClose} />
          <StandardButton label="Create tree" type="submit" isLoading={isLoading} />
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default CreateTreeModel;
