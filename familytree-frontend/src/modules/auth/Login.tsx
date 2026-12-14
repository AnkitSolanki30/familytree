import { FormEvent, useCallback, useEffect, useState } from "react";
import { Form } from "react-bootstrap";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import GoogleButton from "./GoogleButton";
import StandardButton from "../../base/StandardButton/StandardButton";
import StandardCheckbox from "../../base/StandardCheckbox/StandardCheckbox";
import StandardInput from "../../base/StandardInput/StandardInput";
import StandardSelect from "../../base/StandardSelect/StandardSelect";
import { successNotification } from "../../base/Notifications/Notifications";
import { APP, FORGOT_PASSWORD, SIGNUP } from "../../constants/RouteUrls";
import { useAppDispatch } from "../../redux/HooksRedux";
import { googleLogin, loginUser, requestOtp, resendVerification, verifyOtp } from "../../redux/UserModule/Auth/AuthActions";
import { ConditionalRender } from "../../utils/helpers";
import { saveSession } from "../../utils/session";
import { validationFunctions } from "../../utils/validationsUtils";
import {
  LoginValidations,
  NameValidations,
  OtpValidations,
  PhoneValidations,
} from "../../utils/validations/AuthValidations";

const COUNTRY_CODES = [
  { label: "+91 India", value: "+91" },
  { label: "+1 USA/Canada", value: "+1" },
  { label: "+44 UK", value: "+44" },
  { label: "+971 UAE", value: "+971" },
  { label: "+65 Singapore", value: "+65" },
  { label: "+61 Australia", value: "+61" },
];

type Tab = "mobile" | "email";
type MobileStep = "phone" | "otp" | "name";

const Login = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>(params.get("tab") === "email" ? "email" : "mobile");
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [showError, setShowError] = useState(false);

  // mobile
  const [countryCode, setCountryCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [name, setName] = useState("");
  const [step, setStep] = useState<MobileStep>("phone");
  const [resendIn, setResendIn] = useState(0);

  // email
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const finish = (response: any) => {
    saveSession(response.data.data.token, keepSignedIn);
    successNotification(response?.data?.msg);
    navigate(APP, { replace: true });
  };

  const switchTab = (next: Tab) => {
    setTab(next);
    setShowError(false);
  };

  const sendCode = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!validationFunctions.checkFormValidity({ phone, countryCode }, PhoneValidations)) {
      setShowError(true);
      return;
    }
    setIsLoading(true);
    try {
      const response: any = await dispatch(requestOtp({ phone: phone.replace(/[\s-]/g, ""), countryCode }));
      if (response?.status === 200) {
        successNotification(response?.data?.msg);
        setStep("otp");
        setOtp("");
        setShowError(false);
        setResendIn(response?.data?.data?.resendIn ?? 30);
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  const confirmCode = async (e: FormEvent) => {
    e.preventDefault();
    const rules = step === "name" ? { ...OtpValidations, ...NameValidations } : OtpValidations;
    if (!validationFunctions.checkFormValidity({ otp, name }, rules)) {
      setShowError(true);
      return;
    }
    setIsLoading(true);
    try {
      const response: any = await dispatch(
        verifyOtp({
          phone: phone.replace(/[\s-]/g, ""),
          countryCode,
          otp,
          keepSignedIn,
          ...(step === "name" ? { name: name.trim() } : {}),
        }),
      );
      if (response?.status === 200 && response?.data?.data?.needsName) {
        setStep("name");
        setShowError(false);
        return;
      }
      if (response?.status === 200) finish(response);
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  const signInWithEmail = async (e: FormEvent) => {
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
      if (response?.status === 200) finish(response);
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
        if (response?.status === 200) finish(response);
      } catch (error) {
        console.error("catch error", error);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [keepSignedIn],
  );

  return (
    <AuthLayout>
      <div role="tablist" aria-label="Sign-in method" className="auth_tabs">
        <button type="button" role="tab" aria-selected={tab === "mobile"} onClick={() => switchTab("mobile")}>
          Mobile number
        </button>
        <button type="button" role="tab" aria-selected={tab === "email"} onClick={() => switchTab("email")}>
          Email
        </button>
      </div>
      <h1 className="h3 m-0">Welcome</h1>

      <ConditionalRender condition={tab === "mobile" && step === "phone"}>
        <Form autoComplete="off" noValidate onSubmit={sendCode} className="d-flex flex-column gap-3">
          <p className="text-muted m-0">Sign in or create an account with a one-time code.</p>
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
              validations={PhoneValidations.phone.map((rule) =>
                rule.type === "custom" ? { ...rule, validate: (v: any) => rule.validate!(v, { countryCode }) } : rule,
              )}
              className="flex-grow-1"
              autoFocus
            />
          </div>
          <StandardCheckbox label="Keep me signed in" name="keep_mobile" checked={keepSignedIn} onChange={setKeepSignedIn} />
          <StandardButton type="submit" label="Send code" isLoading={isLoading} className="py-2" />
        </Form>
      </ConditionalRender>

      <ConditionalRender condition={tab === "mobile" && step !== "phone"}>
        <Form autoComplete="off" noValidate onSubmit={confirmCode} className="d-flex flex-column gap-3">
          <p className="text-muted m-0">
            Enter the code sent to {countryCode} {phone}.{" "}
            <button type="button" className="btn btn-link p-0 align-baseline" onClick={() => setStep("phone")}>
              Change number
            </button>
          </p>
          <StandardInput
            label="6-digit code"
            name="otp"
            placeholder="123456"
            value={otp}
            onChange={(v) => setOtp(v.replace(/\D/g, "").slice(0, 6))}
            showError={showError}
            validations={OtpValidations.otp}
            disabled={step === "name"}
            autoFocus
          />
          <ConditionalRender condition={step === "name"}>
            <div className="notice_box">Welcome! You are new here. Please tell us your name.</div>
            <StandardInput
              label="Your full name"
              name="name"
              placeholder="e.g. Arjun Sharma"
              value={name}
              onChange={setName}
              showError={showError}
              validations={NameValidations.name}
              autoFocus
            />
          </ConditionalRender>
          <StandardButton type="submit" label={step === "name" ? "Create account" : "Verify and continue"} isLoading={isLoading} className="py-2" />
          <ConditionalRender condition={step === "otp"}>
            <div className="small text-muted">
              {resendIn > 0 ? (
                `You can ask for a new code in ${resendIn} s`
              ) : (
                <button type="button" className="btn btn-link p-0" onClick={() => sendCode()}>
                  Send a new code
                </button>
              )}
            </div>
          </ConditionalRender>
        </Form>
      </ConditionalRender>

      <ConditionalRender condition={tab === "email"}>
        <Form autoComplete="on" noValidate onSubmit={signInWithEmail} className="d-flex flex-column gap-3">
          <StandardInput
            label="Email"
            name="email"
            type="email"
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
            value={password}
            onChange={setPassword}
            showError={showError}
            validations={LoginValidations.password}
          />
          <div className="d-flex justify-content-between align-items-center">
            <StandardCheckbox label="Keep me signed in" name="keep_email" checked={keepSignedIn} onChange={setKeepSignedIn} />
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
          <div className="small text-center">
            New here? <Link to={SIGNUP}>Create an account with email</Link>
          </div>
        </Form>
      </ConditionalRender>

      <GoogleButton onCredential={onGoogle} />
      <p className="small text-muted text-center m-0">By continuing you agree to the Terms and Privacy Policy.</p>
    </AuthLayout>
  );
};

export default Login;
