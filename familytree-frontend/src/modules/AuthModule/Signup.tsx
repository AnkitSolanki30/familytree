import { FormEvent, useState } from "react";
import { Form } from "react-bootstrap";
import { Link } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import StandardButton from "../../base/StandardButton/StandardButton";
import StandardInput from "../../base/StandardInput/StandardInput";
import StandardSelect from "../../base/StandardSelect/StandardSelect";
import { LOGIN } from "../../constants/RouteUrls";
import { useAppDispatch } from "../../redux/HooksRedux";
import { requestAccess } from "../../redux/UserModule/Auth/AuthActions";
import { ConditionalRender } from "../../utils/helpers";
import { validationFunctions } from "../../utils/validationsUtils";
import { PhoneValidations, RequestLoginValidations } from "../../utils/validations/AuthValidations";

const COUNTRY_CODES = [
  { label: "+91 India", value: "+91" },
  { label: "+1 USA/Canada", value: "+1" },
  { label: "+44 UK", value: "+44" },
  { label: "+971 UAE", value: "+971" },
  { label: "+65 Singapore", value: "+65" },
  { label: "+61 Australia", value: "+61" },
];

/**
 * Request login: name, email and mobile number. No account is made here; an admin approves
 * the request and shares a temporary password.
 */
const Signup = () => {
  const dispatch = useAppDispatch();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [showError, setShowError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState<{ name: string; email: string } | null>(null);

  const phoneRules = PhoneValidations.phone.map((rule) =>
    rule.type === "custom" ? { ...rule, validate: (v: any) => rule.validate!(v, { countryCode }) } : rule,
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const apiData = { name: name.trim(), email: email.trim(), phone: phone.replace(/[\s-]/g, ""), countryCode };
    if (!validationFunctions.checkFormValidity(apiData, RequestLoginValidations)) {
      setShowError(true);
      return;
    }
    setIsLoading(true);
    try {
      const response: any = await dispatch(requestAccess(apiData));
      if (response?.status === 201) setSent({ name: apiData.name, email: apiData.email.toLowerCase() });
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout>
      <ConditionalRender condition={!sent}>
        <div>
          <h1 className="h3 m-0">Request login</h1>
          <p className="text-muted m-0 mt-1">
            Tell us who you are. Our admin will create your account and share a temporary password with you.
          </p>
        </div>
        <Form autoComplete="off" noValidate onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          <StandardInput
            label="Full name"
            name="name"
            placeholder="e.g. Arjun Sharma"
            value={name}
            onChange={setName}
            showError={showError}
            validations={RequestLoginValidations.name}
            autoFocus
          />
          <StandardInput
            label="Email"
            name="email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={setEmail}
            showError={showError}
            validations={RequestLoginValidations.email}
          />
          <div className="d-flex gap-2">
            <StandardSelect
              label="Country"
              name="countryCode"
              value={countryCode}
              options={COUNTRY_CODES}
              onChange={setCountryCode}
              className="flex-shrink-0"
            />
            <StandardInput
              label="Mobile number"
              name="phone"
              type="tel"
              placeholder="98765 43210"
              value={phone}
              onChange={setPhone}
              showError={showError}
              validations={phoneRules}
              className="flex-grow-1"
            />
          </div>
          <StandardButton type="submit" label="Request login" isLoading={isLoading} className="py-2" />
        </Form>
        <p className="small text-center m-0">
          Already have an account? <Link to={LOGIN} className="fw-semibold">Sign in</Link>
        </p>
      </ConditionalRender>

      <ConditionalRender condition={!!sent}>
        <div className="request_sent_icon" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </div>
        <h1 className="h3 m-0">Request sent</h1>
        <div className="notice_box" role="status">
          Thanks, <strong>{sent?.name}</strong>. We have your request for <strong>{sent?.email}</strong>. Once our admin
          approves it, they will share a temporary password with you.
        </div>
        <ol className="request_steps">
          <li>Admin approves your request</li>
          <li>You get a temporary password (valid for 7 days)</li>
          <li>Sign in and choose your own password</li>
        </ol>
        <Link to={LOGIN} className="btn btn-outline-secondary py-2">
          Back to sign in
        </Link>
      </ConditionalRender>
    </AuthLayout>
  );
};

export default Signup;
