import { useNavigate } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import ChangePasswordForm from "../../base/ChangePasswordForm/ChangePasswordForm";
import { successNotification } from "../../base/Notifications/Notifications";
import { DASHBOARD, LOGIN } from "../../constants/RouteUrls";
import { useAppDispatch } from "../../redux/HooksRedux";
import { resetAuth } from "../../redux/Admin/Auth/AuthSlice";
import { clearPasswordChangeRequired, clearSession, passwordChangeKeepsSignedIn } from "../../utils/session";

/** A new admin's first sign-in with a temporary password: choose your own before using the console. */
const ChangePassword = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const onChanged = (message: string) => {
    clearPasswordChangeRequired();
    successNotification(message);
    navigate(DASHBOARD, { replace: true });
  };

  const signOut = () => {
    clearSession();
    dispatch(resetAuth());
    navigate(LOGIN, { replace: true });
  };

  return (
    <AuthLayout>
      <div>
        <h1 className="h3 m-0">Choose your password</h1>
        <p className="text-muted m-0 mt-1">You signed in with a temporary password. Set your own to open the admin console.</p>
      </div>
      <ChangePasswordForm submitLabel="Save and continue" keepSignedIn={passwordChangeKeepsSignedIn()} autoFocus onChanged={onChanged} />
      <p className="small text-center m-0">
        <button type="button" className="btn btn-link p-0 fw-semibold" onClick={signOut}>
          Sign out
        </button>
      </p>
    </AuthLayout>
  );
};

export default ChangePassword;
