import { useNavigate } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import ChangePasswordForm from "../../base/ChangePasswordForm/ChangePasswordForm";
import { successNotification } from "../../base/Notifications/Notifications";
import { APP, LOGIN } from "../../constants/RouteUrls";
import { useAppDispatch } from "../../redux/HooksRedux";
import { resetCommon } from "../../redux/CommonAPI/commonSlice";
import { clearPasswordChangeRequired, clearSession, passwordChangeKeepsSignedIn } from "../../utils/session";

/** First sign-in with a temporary password: the user must choose their own before using the app. */
const ChangePassword = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const onChanged = (message: string) => {
    clearPasswordChangeRequired();
    successNotification(message);
    navigate(APP, { replace: true });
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
      <ChangePasswordForm
        submitLabel="Save and continue"
        keepSignedIn={passwordChangeKeepsSignedIn()}
        currentPlaceholder="The temporary password you were given"
        autoFocus
        onChanged={onChanged}
      />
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
