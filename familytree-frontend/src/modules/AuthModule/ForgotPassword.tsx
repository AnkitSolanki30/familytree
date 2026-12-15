import { FormEvent, useState } from "react";
import { Form } from "react-bootstrap";
import { Link } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import StandardButton from "../../base/StandardButton/StandardButton";
import StandardInput from "../../base/StandardInput/StandardInput";
import { LOGIN } from "../../constants/RouteUrls";
import { useAppDispatch } from "../../redux/HooksRedux";
import { requestPasswordHelp } from "../../redux/UserModule/Auth/AuthActions";
import { ConditionalRender } from "../../utils/helpers";
import { validationFunctions } from "../../utils/validationsUtils";
import { EmailValidations } from "../../utils/validations/AuthValidations";

/**
 * Forgot password: asks our admin for a new password. The admin sets a temporary one and shares it;
 * the person chooses their own at the next sign-in. (The emailed reset link is kept for later.)
 */
const ForgotPassword = () => {
  const dispatch = useAppDispatch();
  const [email, setEmail] = useState("");
  const [showError, setShowError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [sentMessage, setSentMessage] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validationFunctions.checkFormValidity({ email: email.trim() }, EmailValidations)) {
      setShowError(true);
      return;
    }
    setIsLoading(true);
    try {
      const response: any = await dispatch(requestPasswordHelp(email.trim()));
      if (response?.status === 200) setSentMessage(response?.data?.msg);
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout>
      <h1 className="h3 m-0">Forgot your password?</h1>
      <ConditionalRender condition={!sentMessage}>
        <Form autoComplete="off" noValidate onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          <p className="text-muted m-0">
            Enter the email you sign in with. Our admin will set a temporary password and share it with you. You then choose a new password when you
            sign in.
          </p>
          <StandardInput label="Email" name="email" type="email" value={email} onChange={setEmail} showError={showError} validations={EmailValidations.email} autoFocus />
          <StandardButton type="submit" label="Ask for a new password" isLoading={isLoading} className="py-2" />
        </Form>
      </ConditionalRender>
      <ConditionalRender condition={sentMessage}>
        <div className="notice_box" role="status">
          {sentMessage}
        </div>
      </ConditionalRender>
      <div className="small text-center">
        <Link to={LOGIN}>Back to sign in</Link>
      </div>
    </AuthLayout>
  );
};

export default ForgotPassword;
