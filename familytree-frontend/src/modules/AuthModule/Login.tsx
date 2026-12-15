import { FormEvent, useCallback, useState } from "react";
import { Form } from "react-bootstrap";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import GoogleButton from "./GoogleButton";
import StandardButton from "../../base/StandardButton/StandardButton";
import StandardCheckbox from "../../base/StandardCheckbox/StandardCheckbox";
import StandardInput from "../../base/StandardInput/StandardInput";
import { successNotification } from "../../base/Notifications/Notifications";
import { APP, CHANGE_PASSWORD, FORGOT_PASSWORD, SIGNUP } from "../../constants/RouteUrls";
import { google_client_id } from "../../constants/Strings";
import { useAppDispatch } from "../../redux/HooksRedux";
import { googleLogin, loginUser, resendVerification } from "../../redux/UserModule/Auth/AuthActions";
import { ConditionalRender } from "../../utils/helpers";
import { markPasswordChangeRequired, saveSession } from "../../utils/session";
import { validationFunctions } from "../../utils/validationsUtils";
import { LoginValidations } from "../../utils/validations/AuthValidations";

/**
 * Sign in with email and password, or with Google.
 * (Mobile code sign-in still exists in the API but is hidden until an SMS provider is set up.)
 */
const Login = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [showError, setShowError] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);

  const finish = (response: any, keep: boolean) => {
    const { token, user } = response.data.data;
    saveSession(token, keep);
    successNotification(response?.data?.msg);
    if (user?.mustChangePassword) {
      // Signed in with a temporary password: choose a new one before anything else.
      markPasswordChangeRequired(keep);
      navigate(CHANGE_PASSWORD, { replace: true });
      return;
    }
    navigate(APP, { replace: true });
  };

  const signIn = async (e: FormEvent) => {
    e.preventDefault();
    const apiData = { email: email.trim(), password };
    if (!validationFunctions.checkFormValidity(apiData, LoginValidations)) {
      setShowError(true);
      return;
    }
    setIsLoading(true);
    setNeedsVerification(false);
    try {
      const response: any = await dispatch(loginUser({ ...apiData, keepSignedIn }));
      if (response?.status === 200) finish(response, keepSignedIn);
    } catch (error: any) {
      if (error?.response?.status === 406) setNeedsVerification(true);
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  const resend = async () => {
    setIsLoading(true);
    try {
      const response: any = await dispatch(resendVerification(email.trim()));
      if (response?.status === 200) successNotification(response?.data?.msg);
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  const onGoogle = useCallback(
    async (idToken: string) => {
      try {
        const response: any = await dispatch(googleLogin(idToken, keepSignedIn));
        if (response?.status === 200) finish(response, keepSignedIn);
      } catch (error) {
        console.error("catch error", error);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [keepSignedIn],
  );

  return (
    <AuthLayout>
      <div>
        <h1 className="h3 m-0">Welcome back</h1>
        <p className="text-muted m-0 mt-1">Sign in with your email and password.</p>
      </div>
      <Form autoComplete="on" noValidate onSubmit={signIn} className="d-flex flex-column gap-3">
        <StandardInput
          label="Email"
          name="email"
          type="email"
          placeholder="you@example.com"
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
        <div className="d-flex justify-content-between align-items-center">
          <StandardCheckbox label="Keep me signed in" name="keep_signed_in" checked={keepSignedIn} onChange={setKeepSignedIn} />
          <Link to={FORGOT_PASSWORD} className="small">
            Forgot password?
          </Link>
        </div>
        <ConditionalRender condition={needsVerification}>
          <div className="notice_box">
            Your email is not verified yet.{" "}
            <button type="button" className="btn btn-link p-0 align-baseline" onClick={resend}>
              Send a new verification link
            </button>
          </div>
        </ConditionalRender>
        <StandardButton type="submit" label="Sign in" isLoading={isLoading} className="py-2" />
      </Form>

      <ConditionalRender condition={!!google_client_id}>
        <div className="or_line">or</div>
      </ConditionalRender>
      <GoogleButton onCredential={onGoogle} />

      <p className="small text-center m-0">
        New here? <Link to={SIGNUP} className="fw-semibold">Request login</Link>
      </p>
      <p className="small text-muted text-center m-0">By continuing you agree to the Terms and Privacy Policy.</p>
    </AuthLayout>
  );
};

export default Login;
