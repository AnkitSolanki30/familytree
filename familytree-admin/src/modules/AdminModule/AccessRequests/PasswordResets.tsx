import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import ConfirmModel from "../../../base/ConfirmModel/ConfirmModel";
import CustomLoader from "../../../base/Loader/CustomLoader";
import { successNotification } from "../../../base/Notifications/Notifications";
import Pager from "../../../base/Pager/Pager";
import StandardButton from "../../../base/StandardButton/StandardButton";
import TempPasswordBanner from "../../../base/TempPasswordBanner/TempPasswordBanner";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { RootState } from "../../../redux/rootReducer";
import { setPendingResets } from "../../../redux/Admin/Ui/UiSlice";
import {
  dismissPasswordReset,
  listPasswordResets,
  setResetTempPassword,
} from "../../../redux/Admin/PasswordResets/PasswordResetsActions";
import { IPasswordReset, IResetSummary, ResetStatus } from "../../../redux/Admin/PasswordResets/PasswordResetsInterface";
import { ConditionalRender, debounceCall, formatWhen } from "../../../utils/helpers";
import RequestsSwitch from "./RequestsSwitch";

const TABS: Array<{ status: ResetStatus; label: string }> = [
  { status: "pending", label: "Waiting" },
  { status: "done", label: "Done" },
  { status: "dismissed", label: "Dismissed" },
];

interface Issued {
  name: string;
  tempPassword: string;
  expiresAt: string;
}

const personName = (row: IPasswordReset) => row.user?.name ?? row.email;

/** "Forgot password" requests: super admins set a temporary password (shown once) or dismiss. */
const PasswordResets = () => {
  const dispatch = useAppDispatch();
  const admin = useSelector((state: RootState) => state.auth.admin);
  const canDecide = admin?.adminRole === "super_admin";

  const [status, setStatus] = useState<ResetStatus>("pending");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<IPasswordReset[]>([]);
  const [summary, setSummary] = useState<IResetSummary>({ pending: 0, done: 0, dismissed: 0 });
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [dialog, setDialog] = useState<{ type: "password" | "dismiss"; request: IPasswordReset } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const response: any = await dispatch(listPasswordResets({ status, search, page }));
      if (response?.status === 200) {
        setRows(response.data.data);
        setSummary(response.data.meta.summary);
        dispatch(setPendingResets(response.data.meta.summary.pending));
        setTotalPages(Math.max(response.data.meta.totalPages, 1));
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  }, [dispatch, status, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  const onSearch = (value: string) => {
    setSearchText(value);
    debounceCall(() => {
      setPage(1);
      setSearch(value);
    });
  };

  const switchTab = (next: ResetStatus) => {
    setStatus(next);
    setPage(1);
  };

  const confirm = async () => {
    if (!dialog) return;
    setIsSaving(true);
    try {
      if (dialog.type === "password") {
        const response: any = await dispatch(setResetTempPassword(dialog.request._id));
        if (response?.status === 200) {
          const { tempPassword, tempPasswordExpiresAt } = response.data.data;
          setIssued({ name: personName(dialog.request), tempPassword, expiresAt: tempPasswordExpiresAt });
        }
      } else {
        const response: any = await dispatch(dismissPasswordReset(dialog.request._id));
        if (response?.status === 200) successNotification(response.data.msg);
      }
    } catch (error) {
      // Already handled by someone else, or the account changed: the list below shows the current state.
      console.error("catch error", error);
    } finally {
      setDialog(null);
      setIsSaving(false);
      await load();
    }
  };

  const handled = status !== "pending";

  return (
    <div id="access_requests" className="admin_page d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3">
        <div>
          <h1 className="h3 m-0">Access requests</h1>
          <p className="text-muted m-0 mt-1">People who forgot their password. Set a temporary password and share it with them.</p>
        </div>
        <div className="search_box">
          <label htmlFor="reset_search" className="visually-hidden">
            Search password resets
          </label>
          <input
            id="reset_search"
            type="search"
            className="form-control"
            placeholder="Search name, email or mobile"
            value={searchText}
            onChange={(e) => onSearch(e.target.value)}
          />
        </div>
      </div>

      <RequestsSwitch active="resets" />

      <ConditionalRender condition={issued}>
        <TempPasswordBanner
          title={`New temporary password for ${issued?.name}`}
          tempPassword={issued?.tempPassword ?? ""}
          expiresAt={issued?.expiresAt ?? ""}
          onClose={() => setIssued(null)}
        />
      </ConditionalRender>

      <div role="tablist" aria-label="Password reset status" className="status_tabs">
        {TABS.map((tab) => (
          <button key={tab.status} type="button" role="tab" aria-selected={status === tab.status} onClick={() => switchTab(tab.status)}>
            {tab.label}
            {tab.status === "pending" ? ` · ${summary.pending}` : ""}
          </button>
        ))}
      </div>

      <div className="admin_table requests_table">
        <ConditionalRender condition={isLoading}>
          <CustomLoader />
        </ConditionalRender>
        <ConditionalRender condition={!isLoading && rows.length === 0}>
          <p className="text-muted text-center py-5 m-0">
            {search ? "No password resets match your search." : status === "pending" ? "Nobody is waiting for a new password." : `No ${status} password resets yet.`}
          </p>
        </ConditionalRender>
        <ConditionalRender condition={!isLoading && rows.length > 0}>
          <table className="table m-0 align-middle">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Mobile</th>
                <th scope="col">{handled ? "Handled" : "Asked"}</th>
                {handled ? <th scope="col">By</th> : null}
                {!handled && canDecide ? <th scope="col" className="text-end">Actions</th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row._id}>
                  <td className="fw-semibold">{row.user?.name ?? "—"}</td>
                  <td>{row.user?.email ?? row.email}</td>
                  <td className="text-nowrap">{row.user?.phone ?? "—"}</td>
                  <td className="text-muted text-nowrap">{formatWhen(handled ? (row.handledAt ?? row.createdAt) : row.createdAt)}</td>
                  {handled ? <td>{row.handledBy?.name ?? "—"}</td> : null}
                  {!handled && canDecide ? (
                    <td className="text-end text-nowrap">
                      <StandardButton
                        label="Set temporary password"
                        ariaLabel={`Set a temporary password for ${personName(row)}`}
                        onClick={() => setDialog({ type: "password", request: row })}
                      />
                      <StandardButton
                        label="Dismiss"
                        variant="outline-secondary"
                        className="ms-2"
                        ariaLabel={`Dismiss the request from ${personName(row)}`}
                        onClick={() => setDialog({ type: "dismiss", request: row })}
                      />
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </ConditionalRender>
      </div>

      <Pager page={page} totalPages={totalPages} onChange={setPage} />

      <p className="small text-muted m-0">
        {canDecide
          ? "Their old password stops working at once. They must choose a new one when they sign in with the temporary password, which works for 7 days."
          : "Only super admins can set temporary passwords."}
      </p>

      <ConditionalRender condition={dialog?.type === "password"}>
        <ConfirmModel
          title={`New temporary password for ${dialog ? personName(dialog.request) : ""}?`}
          body={
            <>
              Their current password stops working at once. You will see the temporary password once, to share with{" "}
              <strong>{dialog?.request.user?.email ?? dialog?.request.email}</strong>.
            </>
          }
          confirmLabel="Set temporary password"
          isLoading={isSaving}
          onConfirm={confirm}
          onClose={() => setDialog(null)}
        />
      </ConditionalRender>
      <ConditionalRender condition={dialog?.type === "dismiss"}>
        <ConfirmModel
          title={`Dismiss the request from ${dialog ? personName(dialog.request) : ""}?`}
          body="Their password stays as it is. They can ask again later."
          confirmLabel="Dismiss"
          isLoading={isSaving}
          onConfirm={confirm}
          onClose={() => setDialog(null)}
        />
      </ConditionalRender>
    </div>
  );
};

export default PasswordResets;
