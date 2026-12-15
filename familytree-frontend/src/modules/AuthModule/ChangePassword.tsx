import { FormEvent, useState } from "react";
import { Form } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import StandardButton from "../../base/StandardButton/StandardButton";
import StandardInput from "../../base/StandardInput/StandardInput";
import { successNotification } from "../../base/Notifications/Notifications";
import { APP, LOGIN } from "../../constants/RouteUrls";
import { useAppDispatch } from "../../redux/HooksRedux";
import { resetCommon } from "../../redux/CommonAPI/commonSlice";
import { changePassword } from "../../redux/UserModule/Auth/AuthActions";
import {
  clearPasswordChangeRequired,
  clearSession,
  passwordChangeKeepsSignedIn,
  saveSession,
} from "../../utils/session";
import { validationFunctions } from "../../utils/validationsUtils";
import { ChangePasswordValidations, PASSWORD_HINT } from "../../utils/validations/AuthValidations";

/** First sign-in with a temporary password: the user must choose their own before using the app. */
const ChangePassword = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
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
      const keepSignedIn = passwordChangeKeepsSignedIn();
      const response: any = await dispatch(changePassword({ ...formData, keepSignedIn }));
      if (response?.status === 200) {
        // The old session ends with the change; the API sends a new one.
        saveSession(response.data.data.token, keepSignedIn);
        clearPasswordChangeRequired();
        successNotification(response?.data?.msg);
        navigate(APP, { replace: true });
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  const signOut = () => {
    clearSession();
    dispatch(resetCommon());
    navigate(LOGIN, { replace: true });
  };

  return (
    <AuthLayout>
      <div>
        <h1 className="h3 m-0">Choose your password</h1>
        <p className="text-muted m-0 mt-1">You signed in with a temporary password. Set your own to continue.</p>
      </div>
      <Form autoComplete="off" noValidate onSubmit={handleSubmit} className="d-flex flex-column gap-3">
        <StandardInput
          label="Current password"
          name="currentPassword"
          type="password"
          placeholder="The temporary password you were given"
          value={currentPassword}
          onChange={setCurrentPassword}
          showError={showError}
          validations={withData("currentPassword")}
          autoFocus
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
        <StandardButton type="submit" label="Save and continue" isLoading={isLoading} className="py-2" />
      </Form>
      <p className="small text-center m-0">
        Not you?{" "}
        <button type="button" className="btn btn-link p-0 align-baseline fw-semibold" onClick={signOut}>
          Sign out
        </button>
      </p>
    </AuthLayout>
  );
};

export default ChangePassword;
