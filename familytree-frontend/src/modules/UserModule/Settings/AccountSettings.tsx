import { FormEvent, useState } from "react";
import { Form } from "react-bootstrap";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import ChangePasswordForm from "../../../base/ChangePasswordForm/ChangePasswordForm";
import DeleteModel from "../../../base/Models/DeleteModel/DeleteModel";
import StandardButton from "../../../base/StandardButton/StandardButton";
import StandardInput from "../../../base/StandardInput/StandardInput";
import StandardSelect from "../../../base/StandardSelect/StandardSelect";
import { successNotification } from "../../../base/Notifications/Notifications";
import { LOGIN } from "../../../constants/RouteUrls";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { resetCommon } from "../../../redux/CommonAPI/commonSlice";
import { deleteMyAccount, updateMe } from "../../../redux/UserModule/User/UserActions";
import { ConditionalRender, timeZones } from "../../../utils/helpers";
import { clearSession, sessionKeepsSignedIn } from "../../../utils/session";
import { validationFunctions } from "../../../utils/validationsUtils";
import { AccountValidations } from "../../../utils/validations/AccountValidations";

const LANGUAGES = [
  { label: "English", value: "en" },
  { label: "हिन्दी (Hindi) — coming soon", value: "hi" },
];
const DATE_FORMATS = [
  { label: "3 Dec 2026", value: "DD MMM YYYY" },
  { label: "03-12-2026", value: "DD-MM-YYYY" },
  { label: "Dec 3, 2026", value: "MMM D, YYYY" },
];

const AccountSettings = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useSelector((state: any) => state.common.userProfile || {});
  const [name, setName] = useState(user.name || "");
  const [timeZone, setTimeZone] = useState(user.timeZone || "Asia/Kolkata");
  const [language, setLanguage] = useState(user.language || "en");
  const [dateFormat, setDateFormat] = useState(user.dateFormat || "DD MMM YYYY");
  const [showError, setShowError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const apiData = { name: name.trim(), timeZone, language, dateFormat };
    if (!validationFunctions.checkFormValidity(apiData, AccountValidations)) {
      setShowError(true);
      return;
    }
    setIsLoading(true);
    try {
      const response: any = await dispatch(updateMe(apiData));
      if (response?.status === 200) successNotification(response?.data?.msg);
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  const deleteAccount = async () => {
    setIsDeleting(true);
    try {
      const response: any = await dispatch(deleteMyAccount());
      if (response?.status === 200) {
        successNotification(response?.data?.msg);
        clearSession();
        dispatch(resetCommon());
        navigate(LOGIN, { replace: true });
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <section className="ft_box">
        <h2 className="ft_label mb-3">My account</h2>
        <Form autoComplete="off" noValidate onSubmit={handleSubmit} className="row g-3">
          <div className="col-md-6">
            <StandardInput label="Name" name="name" value={name} onChange={setName} showError={showError} validations={AccountValidations.name} />
          </div>
          <div className="col-md-6">
            <StandardInput label={user.email ? "Email" : "Mobile"} name="contact" value={user.email || user.phone || ""} onChange={() => {}} disabled />
          </div>
          <div className="col-md-4">
            <StandardSelect
              label="Time zone"
              name="timeZone"
              value={timeZone}
              options={timeZones().map((tz) => ({ label: tz, value: tz }))}
              onChange={setTimeZone}
              showError={showError}
              validations={AccountValidations.timeZone}
            />
          </div>
          <div className="col-md-4">
            <StandardSelect label="Language" name="language" value={language} options={LANGUAGES} onChange={setLanguage} />
          </div>
          <div className="col-md-4">
            <StandardSelect label="Date format" name="dateFormat" value={dateFormat} options={DATE_FORMATS} onChange={setDateFormat} />
          </div>
          <div className="col-12">
            <StandardButton type="submit" label="Save changes" isLoading={isLoading} />
          </div>
        </Form>
      </section>

      <section className="ft_box" aria-labelledby="change_password_heading">
        <h2 id="change_password_heading" className="ft_label mb-3">
          Change password
        </h2>
        <ConditionalRender condition={(user.authProviders ?? []).includes("email")}>
          <div className="change_password_form">
            <ChangePasswordForm
              submitLabel="Change password"
              keepSignedIn={sessionKeepsSignedIn()}
              onChanged={(message) => successNotification(`${message} You have been signed out on your other devices.`)}
            />
          </div>
        </ConditionalRender>
        <ConditionalRender condition={!(user.authProviders ?? []).includes("email")}>
          <p className="small m-0">
            Your account has no password yet: you sign in with Google or a mobile code. To add one, sign out and use{" "}
            <strong>Forgot password?</strong> on the sign-in page with your email.
          </p>
        </ConditionalRender>
      </section>

      <section className="ft_box danger_box">
        <h2 className="ft_label mb-2">Delete my account</h2>
        <p className="small m-0">
          Your account is deleted after 30 days. Signing in before then cancels it. Trees you own pass to your
          longest-serving Editor, or are deleted if there is none.
        </p>
        <StandardButton label="Delete my account…" variant="outline-secondary" className="mt-3 text-danger" onClick={() => setShowDelete(true)} />
      </section>

      <ConditionalRender condition={showDelete}>
        <DeleteModel
          title="Delete your account?"
          body="You will be signed out now. Your account is deleted in 30 days unless you sign in again."
          confirmText="DELETE"
          confirmLabel="Delete my account"
          isLoading={isDeleting}
          onConfirm={deleteAccount}
          onClose={() => setShowDelete(false)}
        />
      </ConditionalRender>
    </div>
  );
};

export default AccountSettings;
