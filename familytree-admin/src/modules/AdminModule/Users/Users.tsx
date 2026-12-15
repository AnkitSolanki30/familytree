import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import ConfirmModel from "../../../base/ConfirmModel/ConfirmModel";
import CustomLoader from "../../../base/Loader/CustomLoader";
import { successNotification } from "../../../base/Notifications/Notifications";
import Pager from "../../../base/Pager/Pager";
import StandardButton from "../../../base/StandardButton/StandardButton";
import StatusPill, { PillKind } from "../../../base/StatusPill/StatusPill";
import TempPasswordBanner from "../../../base/TempPasswordBanner/TempPasswordBanner";
import { PROVIDER_LABELS, ROLE_LABELS } from "../../../constants/Labels";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { RootState } from "../../../redux/rootReducer";
import { blockUser, issueTempPassword, listUsers, signOutUser, unblockUser } from "../../../redux/Admin/Users/UsersActions";
import { ConditionalRender, debounceCall, formatWhen } from "../../../utils/helpers";
import UserDetails from "./UserDetails";

export interface IAdminUser {
  _id: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: string;
  authProviders: string[];
  userType: string;
  adminRole: string | null;
  mustChangePassword: boolean;
  tempPasswordExpiresAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  treesCount: number;
}

type Filter = "all" | "mustChangePassword" | "blocked";
type Action = "signOut" | "tempPassword" | "block" | "unblock";

const TABS: Array<{ filter: Filter; label: string }> = [
  { filter: "all", label: "All" },
  { filter: "mustChangePassword", label: "Must change password" },
  { filter: "blocked", label: "Blocked" },
];

/** The status a person sees in the list, worked out from their account. */
export const userStatus = (u: Pick<IAdminUser, "status" | "mustChangePassword" | "tempPasswordExpiresAt">): { text: string; kind: PillKind } => {
  if (u.status === "blocked") return { text: "Blocked", kind: "red" };
  if (u.mustChangePassword && u.tempPasswordExpiresAt && new Date(u.tempPasswordExpiresAt).getTime() < Date.now()) {
    return { text: "Temporary password expired", kind: "red" };
  }
  if (u.mustChangePassword) return { text: "Must change password", kind: "amber" };
  if (u.status === "pendingDeletion") return { text: "Deleting soon", kind: "grey" };
  return { text: "Active", kind: "green" };
};

const DIALOGS: Record<Action, { title: (n: string) => string; body: string; confirm: string; variant: "primary" | "danger" }> = {
  signOut: { title: (n) => `Sign ${n} out everywhere?`, body: "Every device they are signed in on is signed out. They can sign in again straight away.", confirm: "Sign out everywhere", variant: "primary" },
  tempPassword: {
    title: (n) => `New temporary password for ${n}?`,
    body: "Their current password stops working and they are signed out. They must choose a new password after signing in with this one.",
    confirm: "Create temporary password",
    variant: "primary",
  },
  block: { title: (n) => `Block ${n}?`, body: "They are signed out at once and cannot sign in. Their family trees stay as they are for the other members.", confirm: "Block", variant: "danger" },
  unblock: { title: (n) => `Unblock ${n}?`, body: "They can sign in again.", confirm: "Unblock", variant: "primary" },
};

/** Everyone with an account. Account facts and actions only — never tree contents. */
const Users = () => {
  const dispatch = useAppDispatch();
  const me = useSelector((state: RootState) => state.auth.admin);
  const isSuper = me?.adminRole === "super_admin";
  const [params] = useSearchParams();
  const initialFilter = (["mustChangePassword", "blocked"].includes(params.get("filter") ?? "") ? params.get("filter") : "all") as Filter;

  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<IAdminUser[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ action: Action; user: IAdminUser } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [issued, setIssued] = useState<{ name: string; tempPassword: string; expiresAt: string } | null>(null);
  const [detailsVersion, setDetailsVersion] = useState(0);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const response: any = await dispatch(listUsers({ filter, search, page }));
      if (response?.status === 200) {
        setRows(response.data.data);
        setTotalPages(Math.max(response.data.meta.totalPages, 1));
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  }, [dispatch, filter, search, page]);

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

  const confirm = async () => {
    if (!dialog) return;
    const { action, user } = dialog;
    const thunks = { signOut: signOutUser, tempPassword: issueTempPassword, block: blockUser, unblock: unblockUser };
    setIsSaving(true);
    try {
      const response: any = await dispatch(thunks[action](user._id));
      if (response?.status === 200) {
        if (action === "tempPassword") {
          setIssued({ name: user.name, tempPassword: response.data.data.tempPassword, expiresAt: response.data.data.tempPasswordExpiresAt });
        } else {
          successNotification(response.data.msg);
        }
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsSaving(false);
      setDialog(null);
      setDetailsVersion((v) => v + 1);
      await load();
    }
  };

  /** Admin accounts are managed on the Admins page, and nobody acts on their own account. */
  const canAct = (u: IAdminUser) => u.userType !== "ADMIN" && u._id !== me?._id;

  return (
    <div id="admin_users" className="admin_page d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3">
        <div>
          <h1 className="h3 m-0">Users</h1>
          <p className="text-muted m-0 mt-1">Everyone with an account. Tree contents are never shown here.</p>
        </div>
        <div className="search_box">
          <label htmlFor="user_search" className="visually-hidden">
            Search users
          </label>
          <input id="user_search" type="search" className="form-control" placeholder="Search name, email or mobile" value={searchText} onChange={(e) => onSearch(e.target.value)} />
        </div>
      </div>

      <ConditionalRender condition={issued}>
        <TempPasswordBanner
          title={`New temporary password for ${issued?.name}`}
          tempPassword={issued?.tempPassword ?? ""}
          expiresAt={issued?.expiresAt ?? ""}
          onClose={() => setIssued(null)}
        />
      </ConditionalRender>

      <div role="tablist" aria-label="User status" className="status_tabs">
        {TABS.map((tab) => (
          <button
            key={tab.filter}
            type="button"
            role="tab"
            aria-selected={filter === tab.filter}
            onClick={() => {
              setFilter(tab.filter);
              setPage(1);
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="admin_table">
        <ConditionalRender condition={isLoading}>
          <CustomLoader />
        </ConditionalRender>
        <ConditionalRender condition={!isLoading && rows.length === 0}>
          <p className="text-muted text-center py-5 m-0">{search ? "No users match your search." : "No users here."}</p>
        </ConditionalRender>
        <ConditionalRender condition={!isLoading && rows.length > 0}>
          <table className="table m-0 align-middle users_table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Mobile</th>
                <th scope="col">Status</th>
                <th scope="col">Signs in with</th>
                <th scope="col">Trees</th>
                <th scope="col">Last sign-in</th>
                <th scope="col" className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => {
                const status = userStatus(u);
                return (
                  <tr key={u._id}>
                    <td>
                      <button type="button" className="row_link" onClick={() => setSelectedId(u._id)} aria-label={`Show details for ${u.name}`}>
                        {u.name}
                      </button>
                      {u.userType === "ADMIN" ? <div className="small text-muted">{ROLE_LABELS[u.adminRole ?? ""] ?? "Admin"}</div> : null}
                    </td>
                    <td>{u.email ?? "—"}</td>
                    <td className="text-nowrap">{u.phone ?? "—"}</td>
                    <td>
                      <StatusPill text={status.text} kind={status.kind} />
                    </td>
                    <td className="text-muted">{u.authProviders.map((p) => PROVIDER_LABELS[p] ?? p).join(", ") || "—"}</td>
                    <td>{u.treesCount}</td>
                    <td className="text-muted text-nowrap">{u.lastLoginAt ? formatWhen(u.lastLoginAt) : "Never"}</td>
                    <td className="text-end text-nowrap">
                      {canAct(u) ? (
                        <div className="d-inline-flex gap-2">
                          {u.status !== "blocked" ? (
                            <StandardButton label="Sign out everywhere" variant="outline-secondary" ariaLabel={`Sign ${u.name} out everywhere`} onClick={() => setDialog({ action: "signOut", user: u })} />
                          ) : null}
                          {isSuper && u.email && u.status !== "blocked" ? (
                            <StandardButton label="New temporary password" variant="outline-secondary" ariaLabel={`New temporary password for ${u.name}`} onClick={() => setDialog({ action: "tempPassword", user: u })} />
                          ) : null}
                          {isSuper && u.status !== "blocked" ? (
                            <StandardButton label="Block" variant="outline-secondary" className="danger_outline" ariaLabel={`Block ${u.name}`} onClick={() => setDialog({ action: "block", user: u })} />
                          ) : null}
                          {isSuper && u.status === "blocked" ? (
                            <StandardButton label="Unblock" variant="outline-secondary" ariaLabel={`Unblock ${u.name}`} onClick={() => setDialog({ action: "unblock", user: u })} />
                          ) : null}
                        </div>
                      ) : (
                        <span className="small text-muted">{u._id === me?._id ? "You" : "Manage on Admins"}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ConditionalRender>
      </div>

      <Pager page={page} totalPages={totalPages} onChange={setPage} />

      <ConditionalRender condition={selectedId}>
        <UserDetails key={`${selectedId}-${detailsVersion}`} userId={selectedId!} onClose={() => setSelectedId(null)} />
      </ConditionalRender>

      <ConditionalRender condition={dialog}>
        <ConfirmModel
          title={dialog ? DIALOGS[dialog.action].title(dialog.user.name) : ""}
          body={dialog ? DIALOGS[dialog.action].body : ""}
          confirmLabel={dialog ? DIALOGS[dialog.action].confirm : ""}
          variant={dialog ? DIALOGS[dialog.action].variant : "primary"}
          isLoading={isSaving}
          onConfirm={confirm}
          onClose={() => setDialog(null)}
        />
      </ConditionalRender>
    </div>
  );
};

export default Users;
