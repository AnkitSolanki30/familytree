import { FormEvent, useState } from "react";
import { Form } from "react-bootstrap";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import DeleteModel from "../../../base/Models/DeleteModel/DeleteModel";
import StandardButton from "../../../base/StandardButton/StandardButton";
import StandardInput from "../../../base/StandardInput/StandardInput";
import { successNotification } from "../../../base/Notifications/Notifications";
import { APP } from "../../../constants/RouteUrls";
import { TREE_DELETE, TREE_EDIT } from "../../../constants/RolesPermission";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { loadSession } from "../../../redux/CommonAPI/CommonActions";
import { deleteCurrentTree, leaveCurrentTree, updateCurrentTree } from "../../../redux/UserModule/Trees/TreesActions";
import { ConditionalRender, ROLE_LABELS } from "../../../utils/helpers";
import { clearSelectedTree } from "../../../utils/session";
import { validationFunctions } from "../../../utils/validationsUtils";
import { TreeValidations } from "../../../utils/validations/TreeValidations";

const TreeSettings = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const tree = useSelector((state: any) => state.common.currentTree || {});
  const permissions: string[] = useSelector((state: any) => state.common.permissions || []);
  const canEdit = permissions.includes(TREE_EDIT);
  const canDelete = permissions.includes(TREE_DELETE);
  const [name, setName] = useState(tree.name || "");
  const [description, setDescription] = useState(tree.description || "");
  const [showError, setShowError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [confirm, setConfirm] = useState<"" | "delete" | "leave">("");
  const [isWorking, setIsWorking] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const apiData = { name: name.trim(), description: description.trim() };
    if (!validationFunctions.checkFormValidity(apiData, TreeValidations)) {
      setShowError(true);
      return;
    }
    setIsLoading(true);
    try {
      const response: any = await dispatch(updateCurrentTree(apiData));
      if (response?.status === 200) {
        successNotification(response?.data?.msg);
        await dispatch(loadSession(tree._id));
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  const runConfirmed = async () => {
    setIsWorking(true);
    try {
      const response: any = confirm === "delete" ? await dispatch(deleteCurrentTree(tree.name)) : await dispatch(leaveCurrentTree());
      if (response?.status === 200) {
        successNotification(response?.data?.msg);
        clearSelectedTree();
        setConfirm("");
        // Refresh the session first, so the next screen opens once, already up to date
        // (opening it first and refreshing after reset anything typed there meanwhile).
        await dispatch(loadSession());
        navigate(APP, { replace: true });
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <section className="ft_box">
        <h2 className="ft_label mb-3">This tree</h2>
        <Form autoComplete="off" noValidate onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          <StandardInput label="Tree name" name="tree_name" value={name} onChange={setName} showError={showError} validations={TreeValidations.name} disabled={!canEdit} />
          <StandardInput label="Description" name="tree_description" value={description} onChange={setDescription} showError={showError} validations={TreeValidations.description} disabled={!canEdit} />
          <div className="small text-muted">
            Your role: <strong>{ROLE_LABELS[tree.role]}</strong>
            {canEdit ? "" : " — only the owner can change these details."}
          </div>
          <ConditionalRender condition={canEdit}>
            <div>
              <StandardButton type="submit" label="Save tree details" isLoading={isLoading} />
            </div>
          </ConditionalRender>
        </Form>
      </section>

      <section className="ft_box danger_box">
        <ConditionalRender condition={canDelete}>
          <h2 className="ft_label mb-2">Delete this tree</h2>
          <p className="small m-0">Everyone loses access at once. You can restore it from "Deleted trees" for 30 days.</p>
          <StandardButton label="Delete tree…" variant="outline-secondary" className="mt-3 text-danger" onClick={() => setConfirm("delete")} />
        </ConditionalRender>
        <ConditionalRender condition={!canDelete}>
          <h2 className="ft_label mb-2">Leave this tree</h2>
          <p className="small m-0">You will lose access until someone invites you again. What you added stays in the tree.</p>
          <StandardButton label="Leave tree…" variant="outline-secondary" className="mt-3 text-danger" onClick={() => setConfirm("leave")} />
        </ConditionalRender>
      </section>

      <ConditionalRender condition={confirm}>
        <DeleteModel
          title={confirm === "delete" ? `Delete "${tree.name}"?` : `Leave "${tree.name}"?`}
          body={confirm === "delete" ? "All members lose access. You can restore it within 30 days." : "You will no longer see this tree."}
          confirmText={confirm === "delete" ? tree.name : undefined}
          confirmLabel={confirm === "delete" ? "Delete tree" : "Leave tree"}
          isLoading={isWorking}
          onConfirm={runConfirmed}
          onClose={() => setConfirm("")}
        />
      </ConditionalRender>
    </div>
  );
};

export default TreeSettings;
