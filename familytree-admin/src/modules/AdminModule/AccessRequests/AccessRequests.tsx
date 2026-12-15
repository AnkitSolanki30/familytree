import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import ConfirmModel from "../../../base/ConfirmModel/ConfirmModel";
import CustomLoader from "../../../base/Loader/CustomLoader";
import { successNotification } from "../../../base/Notifications/Notifications";
import StandardButton from "../../../base/StandardButton/StandardButton";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { RootState } from "../../../redux/rootReducer";
import {
  approveAccessRequest,
  listAccessRequests,
  rejectAccessRequest,
} from "../../../redux/Admin/AccessRequests/AccessRequestsActions";
import { IAccessRequest, IRequestSummary, RequestStatus } from "../../../redux/Admin/AccessRequests/AccessRequestsInterface";
import { ConditionalRender, debounceCall, formatWhen } from "../../../utils/helpers";
import "./AccessRequests.scss";

const TABS: Array<{ status: RequestStatus; label: string }> = [
  { status: "pending", label: "Pending" },
  { status: "approved", label: "Approved" },
  { status: "rejected", label: "Rejected" },
];

interface Approved {
  name: string;
  tempPassword: string;
  expiresAt: string;
}

/** Sign-up requests: super admins approve (creates the account + a temporary password) or reject. */
const AccessRequests = () => {
  const dispatch = useAppDispatch();
  const admin = useSelector((state: RootState) => state.auth.admin);
  const canDecide = admin?.adminRole === "super_admin";

  const [status, setStatus] = useState<RequestStatus>("pending");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<IAccessRequest[]>([]);
  const [summary, setSummary] = useState<IRequestSummary>({ pending: 0, approved: 0, rejected: 0 });
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [approved, setApproved] = useState<Approved | null>(null);
  const [copied, setCopied] = useState(false);
  const [dialog, setDialog] = useState<{ type: "approve" | "reject"; request: IAccessRequest } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const response: any = await dispatch(listAccessRequests({ status, search, page }));
      if (response?.status === 200) {
        setRows(response.data.data);
        setSummary(response.data.meta.summary);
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

  const switchTab = (next: RequestStatus) => {
    setStatus(next);
    setPage(1);
  };

  const confirm = async (note: string) => {
    if (!dialog) return;
    setIsSaving(true);
    try {
      if (dialog.type === "approve") {
        const response: any = await dispatch(approveAccessRequest(dialog.request._id));
        if (response?.status === 200) {
          const { tempPassword, tempPasswordExpiresAt } = response.data.data;
          setApproved({ name: dialog.request.name, tempPassword, expiresAt: tempPasswordExpiresAt });
          setCopied(false);
        }
      } else {
        const response: any = await dispatch(rejectAccessRequest(dialog.request._id, note));
        if (response?.status === 200) successNotification(response.data.msg);
      }
      setDialog(null);
      await load();
    } catch (error) {
      console.error("catch error", error);
      // The request may have been handled by someone else: show the current list.
      setDialog(null);
      await load();
    } finally {
      setIsSaving(false);
    }
  };

  const copyPassword = async () => {
    if (!approved) return;
    try {
      await navigator.clipboard.writeText(approved.tempPassword);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const handled = status !== "pending";

  return (
    <div id="access_requests" className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3">
        <div>
          <h1 className="h3 m-0">Access requests</h1>
          <p className="text-muted m-0 mt-1">Approve a request to create the account and get a temporary password to share.</p>
        </div>
        <div className="search_box">
          <label htmlFor="request_search" className="visually-hidden">
            Search requests
          </label>
          <input
            id="request_search"
            type="search"
            className="form-control"
            placeholder="Search name, email or mobile"
            value={searchText}
            onChange={(e) => onSearch(e.target.value)}
          />
        </div>
      </div>

      <ConditionalRender condition={approved}>
        <div className="temp_password_banner" role="status">
          <div className="flex-grow-1">
            <div className="fw-bold">{approved?.name} is approved</div>
            <div className="small mt-1">
              Share this temporary password with them. It is shown only once and works until{" "}
              {approved ? new Date(approved.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : ""}.
            </div>
          </div>
          <div className="d-flex align-items-center gap-2">
            <code className="temp_password" data-testid="temp-password">
              {approved?.tempPassword}
            </code>
            <StandardButton label={copied ? "Copied" : "Copy"} onClick={copyPassword} />
            <button type="button" className="btn-close" aria-label="Hide the temporary password" onClick={() => setApproved(null)} />
          </div>
        </div>
      </ConditionalRender>

      <div role="tablist" aria-label="Request status" className="status_tabs">
        {TABS.map((tab) => (
          <button key={tab.status} type="button" role="tab" aria-selected={status === tab.status} onClick={() => switchTab(tab.status)}>
            {tab.label}
            {tab.status === "pending" ? ` · ${summary.pending}` : ""}
          </button>
        ))}
      </div>

      <div className="requests_table">
        <ConditionalRender condition={isLoading}>
          <CustomLoader />
        </ConditionalRender>
        <ConditionalRender condition={!isLoading && rows.length === 0}>
          <p className="text-muted text-center py-5 m-0">
            {search ? "No requests match your search." : status === "pending" ? "No requests are waiting." : `No ${status} requests yet.`}
          </p>
        </ConditionalRender>
        <ConditionalRender condition={!isLoading && rows.length > 0}>
          <table className="table m-0 align-middle">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Mobile</th>
                <th scope="col">{handled ? "Handled" : "Requested"}</th>
                {handled ? <th scope="col">By</th> : null}
                {status === "rejected" ? <th scope="col">Reason</th> : null}
                {!handled && canDecide ? <th scope="col" className="text-end">Actions</th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row._id}>
                  <td className="fw-semibold">{row.name}</td>
                  <td>{row.email}</td>
                  <td className="text-nowrap">{row.phone}</td>
                  <td className="text-muted text-nowrap">{formatWhen(handled ? (row.reviewedAt ?? row.createdAt) : row.createdAt)}</td>
                  {handled ? <td>{row.reviewedBy?.name ?? "—"}</td> : null}
                  {status === "rejected" ? <td>{row.rejectReason ?? "—"}</td> : null}
                  {!handled && canDecide ? (
                    <td className="text-end text-nowrap">
                      <StandardButton label="Approve" ariaLabel={`Approve ${row.name}`} onClick={() => setDialog({ type: "approve", request: row })} />
                      <StandardButton
                        label="Reject"
                        variant="outline-secondary"
                        className="ms-2 reject_button"
                        ariaLabel={`Reject ${row.name}`}
                        onClick={() => setDialog({ type: "reject", request: row })}
                      />
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </ConditionalRender>
      </div>

      <ConditionalRender condition={totalPages > 1}>
        <div className="d-flex justify-content-end align-items-center gap-2">
          <StandardButton label="Previous" variant="outline-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)} />
          <span className="small text-muted">
            Page {page} of {totalPages}
          </span>
          <StandardButton label="Next" variant="outline-secondary" disabled={page >= totalPages} onClick={() => setPage(page + 1)} />
        </div>
      </ConditionalRender>

      <p className="small text-muted m-0">
        Approved people must change the temporary password the first time they sign in. It stops working after 7 days.
      </p>

      <ConditionalRender condition={dialog?.type === "approve"}>
        <ConfirmModel
          title={`Approve ${dialog?.request.name}?`}
          body={
            <>
              This creates an account for <strong>{dialog?.request.email}</strong> and shows a temporary password once, for you to share with
              them.
            </>
          }
          confirmLabel="Approve"
          isLoading={isSaving}
          onConfirm={confirm}
          onClose={() => setDialog(null)}
        />
      </ConditionalRender>
      <ConditionalRender condition={dialog?.type === "reject"}>
        <ConfirmModel
          title={`Reject ${dialog?.request.name}?`}
          body="No account is created. They can send a new request later."
          confirmLabel="Reject"
          variant="danger"
          noteLabel="Reason (optional, only admins see it)"
          isLoading={isSaving}
          onConfirm={confirm}
          onClose={() => setDialog(null)}
        />
      </ConditionalRender>
    </div>
  );
};

export default AccessRequests;
