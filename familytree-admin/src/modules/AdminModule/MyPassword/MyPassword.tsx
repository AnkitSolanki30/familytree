import ChangePasswordForm from "../../../base/ChangePasswordForm/ChangePasswordForm";
import { successNotification } from "../../../base/Notifications/Notifications";
import { sessionKeepsSignedIn } from "../../../utils/session";

/** An admin changes their own password with their current one (menu → Change password). */
const MyPassword = () => (
  <div className="admin_page d-flex flex-column gap-4">
    <div>
      <h1 className="h3 m-0">Change password</h1>
      <p className="text-muted m-0 mt-1">Your other devices are signed out when you change it.</p>
    </div>
    <div className="admin_card narrow_card p-4">
      <ChangePasswordForm
        submitLabel="Change password"
        keepSignedIn={sessionKeepsSignedIn()}
        autoFocus
        onChanged={(message) => successNotification(`${message} You have been signed out on your other devices.`)}
      />
    </div>
  </div>
);

export default MyPassword;
