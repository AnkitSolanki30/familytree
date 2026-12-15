import { FormEvent, useState } from "react";
import { Form } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import StandardButton from "../../base/StandardButton/StandardButton";
import StandardCheckbox from "../../base/StandardCheckbox/StandardCheckbox";
import StandardInput from "../../base/StandardInput/StandardInput";
import { CHANGE_PASSWORD, DASHBOARD } from "../../constants/RouteUrls";
import { useAppDispatch } from "../../redux/HooksRedux";
import { loginAdmin } from "../../redux/Admin/Auth/AuthActions";
import { markPasswordChangeRequired, saveSession } from "../../utils/session";
import { validationFunctions } from "../../utils/validationsUtils";
import { LoginValidations } from "../../utils/validations/AuthValidations";

/** Admin sign-in: email and password. Family members are refused with the same message as a wrong password. */
const Login = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [keepSignedIn, setKeepSignedIn] = useState(false);
  const [showError, setShowError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const apiData = { email: email.trim(), password };
    if (!validationFunctions.checkFormValidity(apiData, LoginValidations)) {
      setShowError(true);
      return;
    }
    setIsLoading(true);
    try {
      const response: any = await dispatch(loginAdmin({ ...apiData, keepSignedIn }));
      if (response?.status === 200) {
        saveSession(response.data.data.token, keepSignedIn);
        if (response.data.data.user?.mustChangePassword) {
          // A new admin with a temporary password chooses their own first.
          markPasswordChangeRequired(keepSignedIn);
          navigate(CHANGE_PASSWORD, { replace: true });
          return;
        }
        navigate(DASHBOARD, { replace: true });
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div>
        <h1 className="h3 m-0">Admin sign in</h1>
        <p className="text-muted m-0 mt-1">Only FamilyTree admins can sign in here.</p>
      </div>
      <Form autoComplete="on" noValidate onSubmit={handleSubmit} className="d-flex flex-column gap-3">
        <StandardInput
          label="Email"
          name="email"
          type="email"
          placeholder="admin@example.com"
          value={email}
          onChange={setEmail}
          showError={showError}
          validations={LoginValidations.email}
          autoFocus
        />
        <StandardInput
          label="Password"
          name="password"
          type="password"
          placeholder="Your password"
          value={password}
          onChange={setPassword}
          showError={showError}
          validations={LoginValidations.password}
        />
        <StandardCheckbox label="Keep me signed in" name="keep_signed_in" checked={keepSignedIn} onChange={setKeepSignedIn} />
        <StandardButton type="submit" label="Sign in" isLoading={isLoading} className="py-2" />
      </Form>
      <p className="small text-muted text-center m-0">Family member? Use the main FamilyTree site instead.</p>
    </AuthLayout>
  );
};

export default Login;
