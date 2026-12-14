import moment from "moment";
import { useEffect, useState } from "react";
import CustomLoader from "../../../base/Loader/CustomLoader";
import StandardButton from "../../../base/StandardButton/StandardButton";
import { successNotification } from "../../../base/Notifications/Notifications";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { loadSession } from "../../../redux/CommonAPI/CommonActions";
import { listDeletedTrees, restoreTree } from "../../../redux/UserModule/Trees/TreesActions";
import { IDeletedTree } from "../../../redux/UserModule/Trees/TreesInterface";
import { ConditionalRender } from "../../../utils/helpers";

const DeletedTrees = () => {
  const dispatch = useAppDispatch();
  const [rows, setRows] = useState<IDeletedTree[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [restoringId, setRestoringId] = useState("");

  const load = async () => {
    setIsLoading(true);
    try {
      const response: any = await dispatch(listDeletedTrees());
      if (response?.status === 200) setRows(response.data.data || []);
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const restore = async (treeId: string) => {
    setRestoringId(treeId);
    try {
      const response: any = await dispatch(restoreTree(treeId));
      if (response?.status === 200) {
        successNotification(response?.data?.msg);
        await dispatch(loadSession(treeId));
        await load();
      }
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setRestoringId("");
    }
  };

  return (
    <section className="ft_box">
      <h2 className="ft_label mb-3">Deleted trees</h2>
      <ConditionalRender condition={isLoading}>
        <CustomLoader />
      </ConditionalRender>
      <ConditionalRender condition={!isLoading && rows.length === 0}>
        <p className="text-muted m-0">No deleted trees. Trees you delete can be restored here for 30 days.</p>
      </ConditionalRender>
      <ConditionalRender condition={!isLoading && rows.length > 0}>
        <table className="table align-middle m-0">
          <thead>
            <tr>
              <th>Tree</th>
              <th>Deleted on</th>
              <th>Days left to restore</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row._id}>
                <td>{row.name}</td>
                <td>{moment(row.deletedAt).format("DD MMM YYYY")}</td>
                <td>{row.daysLeft}</td>
                <td className="text-end">
                  <StandardButton label="Restore" variant="outline-secondary" isLoading={restoringId === row._id} onClick={() => restore(row._id)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ConditionalRender>
    </section>
  );
};

export default DeletedTrees;
