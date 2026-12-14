import { FormEvent, useState } from "react";
import { Form } from "react-bootstrap";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import StandardButton from "../../../base/StandardButton/StandardButton";
import StandardInput from "../../../base/StandardInput/StandardInput";
import { successNotification } from "../../../base/Notifications/Notifications";
import { HOME } from "../../../constants/RouteUrls";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { loadSession } from "../../../redux/CommonAPI/CommonActions";
import { createTree } from "../../../redux/UserModule/Trees/TreesActions";
import { saveOnboarding } from "../../../redux/UserModule/User/UserActions";
import { suggestTreeName } from "../../../utils/helpers";
import { validationFunctions } from "../../../utils/validationsUtils";
import { TreeValidations } from "../../../utils/validations/TreeValidations";

/**
 * Step 0 of onboarding: name the family tree. People who already finished onboarding once
 * (e.g. after deleting their last tree) go straight to Home; everyone else continues the wizard.
 */
const CreateFirstTree = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useSelector((state: any) => state.common.userProfile || null);
  const [name, setName] = useState(suggestTreeName(user?.name));
  const [showError, setShowError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validationFunctions.checkFormValidity({ name: name.trim() }, TreeValidations)) {
      setShowError(true);
      return;
    }
    setIsLoading(true);
    try {
      const response: any = await dispatch(createTree({ name: name.trim() }));
      if (response?.status === 201) {
        const treeId = response.data.data._id;
        await dispatch(saveOnboarding({ treeId, step: 1 }));
        await dispatch(loadSession(treeId));
        successNotification(response?.data?.msg);
        if (user?.onboarding?.completed) navigate(HOME, { replace: true });
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="ft_box onboarding_card mx-auto" id="create_first_tree">
        <h1 className="h3">Welcome{user?.name ? `, ${user.name.split(" ")[0]}` : ""}!</h1>
        <p className="text-muted">Let's start your family tree. You can rename it any time.</p>
        <Form autoComplete="off" noValidate onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          <StandardInput
            label="Family tree name"
            name="tree_name"
            value={name}
            onChange={setName}
            showError={showError}
            validations={TreeValidations.name}
            autoFocus
          />
          <StandardButton type="submit" label="Create my family tree" isLoading={isLoading} className="py-2" />
        </Form>
    </div>
  );
};

export default CreateFirstTree;
