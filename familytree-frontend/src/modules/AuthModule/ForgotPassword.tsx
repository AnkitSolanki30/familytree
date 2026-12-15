import { FormEvent, useState } from "react";
import { Form } from "react-bootstrap";
import { Link } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import StandardButton from "../../base/StandardButton/StandardButton";
import StandardInput from "../../base/StandardInput/StandardInput";
import { LOGIN } from "../../constants/RouteUrls";
import { useAppDispatch } from "../../redux/HooksRedux";
import { forgotPassword } from "../../redux/UserModule/Auth/AuthActions";
import { ConditionalRender } from "../../utils/helpers";
import { validationFunctions } from "../../utils/validationsUtils";
import { EmailValidations } from "../../utils/validations/AuthValidations";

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
      const response: any = await dispatch(forgotPassword(email.trim()));
      if (response?.status === 200) setSentMessage(response?.data?.msg);
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout>
      <h1 className="h3 m-0">Reset your password</h1>
      <ConditionalRender condition={!sentMessage}>
        <Form autoComplete="off" noValidate onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          <p className="text-muted m-0">Enter your email and we will send you a link to choose a new password.</p>
          <StandardInput label="Email" name="email" type="email" value={email} onChange={setEmail} showError={showError} validations={EmailValidations.email} autoFocus />
          <StandardButton type="submit" label="Send reset link" isLoading={isLoading} className="py-2" />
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
