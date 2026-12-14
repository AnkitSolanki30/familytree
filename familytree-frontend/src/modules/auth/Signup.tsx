import { FormEvent, useState } from "react";
import { Form } from "react-bootstrap";
import { Link } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import StandardButton from "../../base/StandardButton/StandardButton";
import StandardInput from "../../base/StandardInput/StandardInput";
import { successNotification } from "../../base/Notifications/Notifications";
import { LOGIN } from "../../constants/RouteUrls";
import { useAppDispatch } from "../../redux/HooksRedux";
import { registerUser, resendVerification } from "../../redux/UserModule/Auth/AuthActions";
import { ConditionalRender } from "../../utils/helpers";
import { validationFunctions } from "../../utils/validationsUtils";
import { PASSWORD_HINT, SignupValidations } from "../../utils/validations/AuthValidations";

const Signup = () => {
  const dispatch = useAppDispatch();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showError, setShowError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [sentTo, setSentTo] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const apiData = { name: name.trim(), email: email.trim(), password };
    if (!validationFunctions.checkFormValidity(apiData, SignupValidations)) {
      setShowError(true);
      return;
    }
    setIsLoading(true);
    try {
      const response: any = await dispatch(registerUser(apiData));
      if (response?.status === 201) setSentTo(apiData.email);
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  const resend = async () => {
    setIsLoading(true);
    try {
      const response: any = await dispatch(resendVerification(sentTo));
      if (response?.status === 200) successNotification(response?.data?.msg);
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout>
      <h1 className="h3 m-0">Create your account</h1>
      <ConditionalRender condition={!sentTo}>
        <Form autoComplete="off" noValidate onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          <StandardInput label="Your full name" name="name" value={name} onChange={setName} showError={showError} validations={SignupValidations.name} autoFocus />
          <StandardInput label="Email" name="email" type="email" value={email} onChange={setEmail} showError={showError} validations={SignupValidations.email} />
          <div>
            <StandardInput label="Password" name="password" type="password" value={password} onChange={setPassword} showError={showError} validations={SignupValidations.password} />
            <div className="form-text">{PASSWORD_HINT}</div>
          </div>
          <StandardButton type="submit" label="Create account" isLoading={isLoading} className="py-2" />
        </Form>
      </ConditionalRender>
      <ConditionalRender condition={sentTo}>
        <div className="notice_box" role="status">
          We sent a link to <strong>{sentTo}</strong>. Open it to verify your email and finish signing up.
        </div>
        <StandardButton label="Send the link again" variant="outline-secondary" onClick={resend} isLoading={isLoading} />
      </ConditionalRender>
      <div className="small text-center">
        Already have an account? <Link to={LOGIN}>Sign in</Link> · Prefer your mobile? <Link to={LOGIN}>Use a code</Link>
      </div>
    </AuthLayout>
  );
};

export default Signup;
