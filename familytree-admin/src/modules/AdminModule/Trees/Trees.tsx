import { useCallback, useEffect, useState } from "react";
import CustomLoader from "../../../base/Loader/CustomLoader";
import Pager from "../../../base/Pager/Pager";
import StatusPill from "../../../base/StatusPill/StatusPill";
import { TREE_ROLE_LABELS } from "../../../constants/Labels";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { getTreeMembers, listTrees } from "../../../redux/Admin/Trees/TreesActions";
import { ConditionalRender, debounceCall, formatDate } from "../../../utils/helpers";

interface ITreeRow {
  _id: string;
  name: string;
  owner: { _id: string; name: string; email: string | null } | null;
  peopleCount: number;
  membersCount: number;
  createdAt: string;
  isDeleted: boolean;
  restorableDaysLeft: number | null;
}

interface IMembers {
  tree: { _id: string; name: string };
  members: Array<{ _id: string; role: string; user: { _id: string; name: string; email: string | null } }>;
}

/** Size and owner of every tree. People and their details are never shown in the admin console. */
const Trees = () => {
  const dispatch = useAppDispatch();
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<ITreeRow[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [members, setMembers] = useState<IMembers | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const response: any = await dispatch(listTrees({ search, page }));
      if (response?.status === 200) {
        setRows(response.data.data);
        setTotalPages(Math.max(response.data.meta.totalPages, 1));
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  }, [dispatch, search, page]);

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

  const openMembers = async (id: string) => {
    try {
      const response: any = await dispatch(getTreeMembers(id));
      if (response?.status === 200) setMembers(response.data.data);
    } catch (error) {
      console.error("catch error", error);
    }
  };

  return (
    <div id="admin_trees" className="admin_page d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3">
        <div>
          <h1 className="h3 m-0">Family trees</h1>
          <p className="text-muted m-0 mt-1">Size and owner of every tree. People and their details are not shown.</p>
        </div>
        <div className="search_box">
          <label htmlFor="tree_search" className="visually-hidden">
            Search trees
          </label>
          <input id="tree_search" type="search" className="form-control" placeholder="Search tree or owner" value={searchText} onChange={(e) => onSearch(e.target.value)} />
        </div>
      </div>

      <div className="admin_table">
        <ConditionalRender condition={isLoading}>
          <CustomLoader />
        </ConditionalRender>
        <ConditionalRender condition={!isLoading && rows.length === 0}>
          <p className="text-muted text-center py-5 m-0">{search ? "No trees match your search." : "No family trees yet."}</p>
        </ConditionalRender>
        <ConditionalRender condition={!isLoading && rows.length > 0}>
          <table className="table m-0 align-middle">
            <thead>
              <tr>
                <th scope="col">Tree</th>
                <th scope="col">Owner</th>
                <th scope="col">People</th>
                <th scope="col">Members</th>
                <th scope="col">Created</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t._id}>
                  <td>
                    <button type="button" className="row_link" onClick={() => openMembers(t._id)} aria-label={`Show members of ${t.name}`}>
                      {t.name}
                    </button>
                  </td>
                  <td>
                    {t.owner ? (
                      <>
                        {t.owner.name}
                        <div className="small text-muted">{t.owner.email ?? ""}</div>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>{t.peopleCount}</td>
                  <td>{t.membersCount}</td>
                  <td className="text-muted text-nowrap">{formatDate(t.createdAt)}</td>
                  <td>
                    {!t.isDeleted ? (
                      <StatusPill text="Active" kind="green" />
                    ) : t.restorableDaysLeft !== null ? (
                      <StatusPill text={`In bin · ${t.restorableDaysLeft} days to restore`} kind="grey" />
                    ) : (
                      <StatusPill text="Deleted" kind="grey" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ConditionalRender>
      </div>

      <Pager page={page} totalPages={totalPages} onChange={setPage} />

      <ConditionalRender condition={members}>
        <section className="admin_card" aria-label="Tree members">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h6 fw-bold m-0">{members?.tree.name} · members</h2>
            <button type="button" className="btn-close" aria-label="Close the members" onClick={() => setMembers(null)} />
          </div>
          <ul className="list-unstyled d-flex flex-wrap gap-2 m-0">
            {members?.members.map((m) => (
              <li key={m._id}>
                <StatusPill text={`${m.user.name} · ${TREE_ROLE_LABELS[m.role] ?? m.role}`} kind={m.role === "OWNER" ? "blue" : "grey"} />
              </li>
            ))}
          </ul>
          <p className="small text-muted mt-3 mb-0">Moving ownership to another member comes later, with the support-access rules.</p>
        </section>
      </ConditionalRender>
    </div>
  );
};

export default Trees;
