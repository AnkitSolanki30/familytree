import { useCallback, useEffect, useState } from "react";
import CustomLoader from "../../../base/Loader/CustomLoader";
import Pager from "../../../base/Pager/Pager";
import StatusPill, { PillKind } from "../../../base/StatusPill/StatusPill";
import { ACTION_LABELS, ROLE_LABELS } from "../../../constants/Labels";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { listAudit } from "../../../redux/Admin/Audit/AuditActions";
import { ConditionalRender, formatWhen } from "../../../utils/helpers";

interface IAuditRow {
  _id: string;
  action: string;
  actor: { _id: string; name: string; email: string } | null;
  actorEmail?: string;
  details: Record<string, any>;
  ip?: string;
  createdAt: string;
}

const ACTION_KIND: Record<string, PillKind> = {
  "access_request.approved": "green",
  "access_request.rejected": "amber",
  "user.blocked": "red",
  "user.unblocked": "green",
  "user.signed_out_everywhere": "blue",
  "user.temp_password_issued": "blue",
  "admin.added": "blue",
  "admin.role_changed": "blue",
  "admin.removed": "red",
};

/** "About" column: who or what the action was about, from the saved details (never passwords). */
export const describeTarget = (row: IAuditRow): string => {
  const d = row.details ?? {};
  const who = [d.name, d.email].filter(Boolean).join(" · ");
  if (row.action === "access_request.rejected" && d.reason) return `${who} · reason: ${d.reason}`;
  if (row.action === "admin.role_changed") return `${who} · ${ROLE_LABELS[d.from] ?? d.from} → ${ROLE_LABELS[d.to] ?? d.to}`;
  if (row.action === "user.temp_password_issued" && d.passwordResetId) return `${who} · asked for a new password`;
  if (row.action === "admin.added") return `${who} · ${ROLE_LABELS[d.role] ?? d.role}${d.newAccount ? " (new account)" : ""}`;
  return who || "—";
};

/** Every action taken in the console, newest first. Read-only. */
const AuditLog = () => {
  const dispatch = useAppDispatch();
  const [action, setAction] = useState("");
  const [actor, setActor] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<IAuditRow[]>([]);
  const [actors, setActors] = useState<Array<{ _id: string; name?: string; email?: string }>>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const response: any = await dispatch(listAudit({ action, actor, from, to, page }));
      if (response?.status === 200) {
        setRows(response.data.data);
        setActors(response.data.meta.actors ?? []);
        setTotalPages(Math.max(response.data.meta.totalPages, 1));
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  }, [dispatch, action, actor, from, to, page]);

  useEffect(() => {
    load();
  }, [load]);

  const change = (setter: (v: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };

  return (
    <div id="admin_audit" className="admin_page d-flex flex-column gap-4">
      <div>
        <h1 className="h3 m-0">Audit log</h1>
        <p className="text-muted m-0 mt-1">Every action taken in this console, newest first. Nothing here can be changed or deleted.</p>
      </div>

      <div className="d-flex flex-wrap gap-3 align-items-end">
        <label className="d-flex flex-column gap-1 small fw-medium">
          Action
          <select className="form-select" value={action} onChange={(e) => change(setAction)(e.target.value)}>
            <option value="">All actions</option>
            {Object.entries(ACTION_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="d-flex flex-column gap-1 small fw-medium">
          Admin
          <select className="form-select" value={actor} onChange={(e) => change(setActor)(e.target.value)}>
            <option value="">Everyone</option>
            {actors.map((a) => (
              <option key={a._id} value={a._id}>
                {a.name ?? a.email}
              </option>
            ))}
          </select>
        </label>
        <label className="d-flex flex-column gap-1 small fw-medium">
          From
          <input type="date" className="form-control" value={from} max={to || undefined} onChange={(e) => change(setFrom)(e.target.value)} />
        </label>
        <label className="d-flex flex-column gap-1 small fw-medium">
          To
          <input type="date" className="form-control" value={to} min={from || undefined} onChange={(e) => change(setTo)(e.target.value)} />
        </label>
      </div>

      <div className="admin_table">
        <ConditionalRender condition={isLoading}>
          <CustomLoader />
        </ConditionalRender>
        <ConditionalRender condition={!isLoading && rows.length === 0}>
          <p className="text-muted text-center py-5 m-0">No actions match these filters.</p>
        </ConditionalRender>
        <ConditionalRender condition={!isLoading && rows.length > 0}>
          <table className="table m-0 align-middle">
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Admin</th>
                <th scope="col">Action</th>
                <th scope="col">About</th>
                <th scope="col">From</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id}>
                  <td className="text-muted text-nowrap">{formatWhen(r.createdAt)}</td>
                  <td>{r.actor?.name ?? r.actorEmail ?? "—"}</td>
                  <td>
                    <StatusPill text={ACTION_LABELS[r.action] ?? r.action} kind={ACTION_KIND[r.action] ?? "grey"} />
                  </td>
                  <td>{describeTarget(r)}</td>
                  <td className="text-muted text-nowrap small">{r.ip ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ConditionalRender>
      </div>

      <Pager page={page} totalPages={totalPages} onChange={setPage} />
    </div>
  );
};

export default AuditLog;
