import { FormEvent, useState } from "react";
import { Form } from "react-bootstrap";
import StandardButton from "../StandardButton/StandardButton";
import StandardInput from "../StandardInput/StandardInput";
import { useAppDispatch } from "../../redux/HooksRedux";
import { changePassword } from "../../redux/UserModule/Auth/AuthActions";
import { saveSession } from "../../utils/session";
import { validationFunctions } from "../../utils/validationsUtils";
import { ChangePasswordValidations, PASSWORD_HINT } from "../../utils/validations/AuthValidations";

interface Props {
  submitLabel: string;
  /** Keep the new session for 30 days ("keep me signed in") or until the browser closes. */
  keepSignedIn: boolean;
  currentPlaceholder?: string;
  autoFocus?: boolean;
  /** Runs after the change; the new session is already saved. */
  onChanged: (message: string) => void;
}

/**
 * Current password + new password + confirm. Used at first sign-in (temporary password) and in
 * Settings. The change signs out every other device; this one gets a new session from the API.
 */
const ChangePasswordForm = ({ submitLabel, keepSignedIn, currentPlaceholder, autoFocus, onChanged }: Props) => {
  const dispatch = useAppDispatch();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showError, setShowError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const formData = { currentPassword, newPassword, confirmPassword };

  const withData = (key: keyof typeof ChangePasswordValidations) =>
    ChangePasswordValidations[key].map((rule) =>
      rule.type === "custom" ? { ...rule, validate: (v: any) => rule.validate!(v, formData) } : rule,
    );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validationFunctions.checkFormValidity(formData, ChangePasswordValidations)) {
      setShowError(true);
      return;
    }
    setIsLoading(true);
    try {
      const response: any = await dispatch(changePassword({ ...formData, keepSignedIn }));
      if (response?.status === 200) {
        // The old session ends with the change; the API sends a new one.
        saveSession(response.data.data.token, keepSignedIn);
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setShowError(false);
        onChanged(response?.data?.msg);
      }
    } catch (error) {
      // The reason (for example a wrong current password) is shown by the API error message.
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Form autoComplete="off" noValidate onSubmit={handleSubmit} className="d-flex flex-column gap-3">
      <StandardInput
        label="Current password"
        name="currentPassword"
        type="password"
        placeholder={currentPlaceholder}
        value={currentPassword}
        onChange={setCurrentPassword}
        showError={showError}
        validations={withData("currentPassword")}
        autoFocus={autoFocus}
      />
      <div>
        <StandardInput
          label="New password"
          name="newPassword"
          type="password"
          value={newPassword}
          onChange={setNewPassword}
          showError={showError}
          validations={withData("newPassword")}
        />
        <div className="form-text">{PASSWORD_HINT}</div>
      </div>
      <StandardInput
        label="Confirm new password"
        name="confirmPassword"
        type="password"
        value={confirmPassword}
        onChange={setConfirmPassword}
        showError={showError}
        validations={withData("confirmPassword")}
      />
      <div>
        <StandardButton type="submit" label={submitLabel} isLoading={isLoading} className="py-2" />
      </div>
    </Form>
  );
};

export default ChangePasswordForm;
