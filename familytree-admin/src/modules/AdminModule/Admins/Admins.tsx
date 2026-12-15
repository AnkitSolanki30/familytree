import { FormEvent, useCallback, useEffect, useState } from "react";
import { Form } from "react-bootstrap";
import { useSelector } from "react-redux";
import ConfirmModel from "../../../base/ConfirmModel/ConfirmModel";
import CustomLoader from "../../../base/Loader/CustomLoader";
import { successNotification } from "../../../base/Notifications/Notifications";
import StandardButton from "../../../base/StandardButton/StandardButton";
import StandardInput from "../../../base/StandardInput/StandardInput";
import StatusPill from "../../../base/StatusPill/StatusPill";
import TempPasswordBanner from "../../../base/TempPasswordBanner/TempPasswordBanner";
import { ROLE_LABELS } from "../../../constants/Labels";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { RootState } from "../../../redux/rootReducer";
import { addAdmin, changeAdminRole, listAdmins, removeAdmin } from "../../../redux/Admin/Admins/AdminsActions";
import { ConditionalRender, formatWhen } from "../../../utils/helpers";
import { validationFunctions } from "../../../utils/validationsUtils";
import { AddAdminValidations } from "../../../utils/validations/AuthValidations";

interface IAdminRow {
  _id: string;
  name: string;
  email: string;
  adminRole: "super_admin" | "support";
  mustChangePassword: boolean;
  lastLoginAt: string | null;
}

const ROLES = [
  { value: "support", label: "Support" },
  { value: "super_admin", label: "Super admin" },
];

/** Who can use the admin console. Super admins only. */
const Admins = () => {
  const dispatch = useAppDispatch();
  const me = useSelector((state: RootState) => state.auth.admin);
  const [rows, setRows] = useState<IAdminRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("support");
  const [showError, setShowError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [created, setCreated] = useState<{ name: string; tempPassword: string; expiresAt: string } | null>(null);
  const [removing, setRemoving] = useState<IAdminRow | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const response: any = await dispatch(listAdmins());
      if (response?.status === 200) setRows(response.data.data);
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  }, [dispatch]);

  useEffect(() => {
    load();
  }, [load]);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!validationFunctions.checkFormValidity({ email: email.trim() }, AddAdminValidations)) {
      setShowError(true);
      return;
    }
    setIsSaving(true);
    try {
      const response: any = await dispatch(addAdmin({ email: email.trim(), role, ...(name.trim() ? { name: name.trim() } : {}) }));
      if (response?.status === 201) {
        const { admin, tempPassword, tempPasswordExpiresAt } = response.data.data;
        if (tempPassword) setCreated({ name: admin.name, tempPassword, expiresAt: tempPasswordExpiresAt });
        else successNotification(response.data.msg);
        setEmail("");
        setName("");
        setRole("support");
        setShowError(false);
        await load();
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsSaving(false);
    }
  };

  const changeRole = async (admin: IAdminRow, next: string) => {
    try {
      const response: any = await dispatch(changeAdminRole(admin._id, next));
      if (response?.status === 200) successNotification(response.data.msg);
    } catch (error) {
      console.error("catch error", error);
    } finally {
      await load();
    }
  };

  const remove = async () => {
    if (!removing) return;
    setIsSaving(true);
    try {
      const response: any = await dispatch(removeAdmin(removing._id));
      if (response?.status === 200) successNotification(response.data.msg);
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsSaving(false);
      setRemoving(null);
      await load();
    }
  };

  return (
    <div id="admin_admins" className="admin_page d-flex flex-column gap-4">
      <div>
        <h1 className="h3 m-0">Admins</h1>
        <p className="text-muted m-0 mt-1">People who can use this console. Only super admins see this page.</p>
      </div>

      <ConditionalRender condition={created}>
        <TempPasswordBanner
          title={`${created?.name} is now an admin`}
          tempPassword={created?.tempPassword ?? ""}
          expiresAt={created?.expiresAt ?? ""}
          onClose={() => setCreated(null)}
        />
      </ConditionalRender>

      <div className="admin_table">
        <ConditionalRender condition={isLoading}>
          <CustomLoader />
        </ConditionalRender>
        <ConditionalRender condition={!isLoading}>
          <table className="table m-0 align-middle">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Role</th>
                <th scope="col">Last sign-in</th>
                <th scope="col" className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => {
                const isMe = a._id === me?._id;
                return (
                  <tr key={a._id}>
                    <td className="fw-semibold">
                      {a.name}
                      {isMe ? " (you)" : ""}
                      {a.mustChangePassword ? <div className="small text-muted fw-normal">Has not chosen a password yet</div> : null}
                    </td>
                    <td>{a.email}</td>
                    <td>
                      <StatusPill text={ROLE_LABELS[a.adminRole]} kind={a.adminRole === "super_admin" ? "blue" : "grey"} />
                    </td>
                    <td className="text-muted text-nowrap">{a.lastLoginAt ? formatWhen(a.lastLoginAt) : "Never"}</td>
                    <td className="text-end text-nowrap">
                      {isMe ? (
                        <span className="small text-muted">You cannot change your own role</span>
                      ) : (
                        <div className="d-inline-flex align-items-center gap-2">
                          <label className="small d-inline-flex align-items-center gap-2">
                            Role
                            <select
                              className="form-select form-select-sm"
                              aria-label={`Role for ${a.name}`}
                              value={a.adminRole}
                              onChange={(e) => changeRole(a, e.target.value)}
                            >
                              {ROLES.map((r) => (
                                <option key={r.value} value={r.value}>
                                  {r.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <StandardButton label="Remove admin" variant="outline-secondary" className="danger_outline" ariaLabel={`Remove ${a.name} as admin`} onClick={() => setRemoving(a)} />
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ConditionalRender>
      </div>

      <section className="admin_card add_admin" aria-labelledby="add_admin_title">
        <h2 id="add_admin_title" className="h6 fw-bold mb-3">
          Add admin
        </h2>
        <Form noValidate onSubmit={add} className="d-flex flex-column gap-3">
          <StandardInput label="Email" name="admin_email" type="email" placeholder="colleague@example.com" value={email} onChange={setEmail} showError={showError} validations={AddAdminValidations.email} />
          <StandardInput label="Name (only for a new account)" name="admin_name" placeholder="e.g. Neha Verma" value={name} onChange={setName} />
          <fieldset>
            <legend className="fs-6 fw-medium mb-2">Role</legend>
            {ROLES.map((r) => (
              <Form.Check key={r.value} inline type="radio" id={`role_${r.value}`} name="admin_role" label={r.label} checked={role === r.value} onChange={() => setRole(r.value)} />
            ))}
          </fieldset>
          <p className="small text-muted m-0">
            Existing account: it becomes an admin and keeps its password. New email: an account is made with a temporary password, shown once.
          </p>
          <div>
            <StandardButton type="submit" label="Add admin" isLoading={isSaving} />
          </div>
        </Form>
      </section>

      <ConditionalRender condition={removing}>
        <ConfirmModel
          title={`Remove ${removing?.name} as admin?`}
          body="They can no longer use the admin console. Their account stays as a normal family account."
          confirmLabel="Remove admin"
          variant="danger"
          isLoading={isSaving}
          onConfirm={remove}
          onClose={() => setRemoving(null)}
        />
      </ConditionalRender>
    </div>
  );
};

export default Admins;
