import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import CustomLoader from "../../../base/Loader/CustomLoader";
import StandardButton from "../../../base/StandardButton/StandardButton";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { list__Feature__ } from "../../../redux/UserModule/__Feature__/__Feature__Actions";
import { I__Feature__ } from "../../../redux/UserModule/__Feature__/__Feature__Interface";
import { ConditionalRender } from "../../../utils/helpers";
import __Feature__Form from "./__Feature__Form";
import "./__Feature__.scss";

/**
 * List page. In Phase 0 swap the plain list for FormHeaderComponent + StandardTable + DeleteModel
 * once those base components exist.
 */
const __Feature__Board = () => {
  const dispatch = useAppDispatch();
  const searchText = useSelector((state: any) => state.common.searchText || "");
  const [rows, setRows] = useState<I__Feature__[]>([]);
  const [page] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const load = async () => {
    setIsLoading(true);
    try {
      const response: any = await dispatch(list__Feature__({ page, limit: 25, search: searchText }));
      if (response?.status === 200) setRows(response?.data?.data || []);
    } catch (error) {
      console.error("catch error", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, searchText]);

  return (
    <div id="__feature___screen">
      <div className="d-flex align-items-center mb-3">
        <h1 className="h4 m-0">__Feature__</h1>
        <StandardButton className="ms-auto" label="+ Add" onClick={() => setShowForm(true)} />
      </div>
      <ConditionalRender condition={showForm}>
        <__Feature__Form onSaved={() => { setShowForm(false); load(); }} onCancel={() => setShowForm(false)} />
      </ConditionalRender>
      <ConditionalRender condition={isLoading}>
        <CustomLoader />
      </ConditionalRender>
      <ConditionalRender condition={!isLoading}>
        <ul className="list-unstyled">
          {rows.map((row) => (
            <li key={row._id}>{row.name}</li>
          ))}
        </ul>
      </ConditionalRender>
    </div>
  );
};

export default __Feature__Board;
