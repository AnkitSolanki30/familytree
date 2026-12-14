import { FormEvent, useState } from "react";
import { Form } from "react-bootstrap";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import StandardButton from "../../base/StandardButton/StandardButton";
import StandardInput from "../../base/StandardInput/StandardInput";
import { successNotification } from "../../base/Notifications/Notifications";
import { FORGOT_PASSWORD, LOGIN } from "../../constants/RouteUrls";
import { useAppDispatch } from "../../redux/HooksRedux";
import { resetPassword } from "../../redux/UserModule/Auth/AuthActions";
import { validationFunctions } from "../../utils/validationsUtils";
import { PASSWORD_HINT, ResetPasswordValidations } from "../../utils/validations/AuthValidations";

const ResetPassword = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showError, setShowError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const data = { password, confirmPassword };
    if (!validationFunctions.checkFormValidity(data, ResetPasswordValidations)) {
      setShowError(true);
      return;
    }
    setIsLoading(true);
    try {
      const response: any = await dispatch(resetPassword({ token: params.get("token") || "", password }));
      if (response?.status === 200) {
        successNotification(response?.data?.msg);
        navigate(`${LOGIN}?tab=email`, { replace: true });
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  const confirmRules = ResetPasswordValidations.confirmPassword.map((rule) =>
    rule.type === "custom" ? { ...rule, validate: (v: any) => v === password } : rule,
  );

  return (
    <AuthLayout>
      <h1 className="h3 m-0">Choose a new password</h1>
      <Form autoComplete="off" noValidate onSubmit={handleSubmit} className="d-flex flex-column gap-3">
        <div>
          <StandardInput label="New password" name="password" type="password" value={password} onChange={setPassword} showError={showError} validations={ResetPasswordValidations.password} autoFocus />
          <div className="form-text">{PASSWORD_HINT}</div>
        </div>
        <StandardInput label="Type it again" name="confirmPassword" type="password" value={confirmPassword} onChange={setConfirmPassword} showError={showError} validations={confirmRules} />
        <StandardButton type="submit" label="Save new password" isLoading={isLoading} className="py-2" />
      </Form>
      <div className="small text-center">
        Link expired? <Link to={FORGOT_PASSWORD}>Ask for a new one</Link>
      </div>
    </AuthLayout>
  );
};

export default ResetPassword;
