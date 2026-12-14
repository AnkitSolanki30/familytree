import { useEffect, useState } from "react";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { getHealth } from "../../../redux/CommonAPI/CommonActions";
import CustomLoader from "../../../base/Loader/CustomLoader";
import { ConditionalRender } from "../../../utils/helpers";
import "./SetupStatus.scss";

/** Temporary landing page that proves the web app, API and database are wired together. */
const SetupStatus = () => {
  const dispatch = useAppDispatch();
  const [isLoading, setIsLoading] = useState(true);
  const [api, setApi] = useState<"up" | "down">("down");
  const [db, setDb] = useState<"up" | "down">("down");

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      try {
        const response: any = await dispatch(getHealth());
        if (response?.status === 200) {
          setApi("up");
          setDb(response?.data?.data?.db === "up" ? "up" : "down");
        }
      } catch (error) {
        console.error("catch error", error);
        setApi("down");
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [dispatch]);

  return (
    <div id="setup_status_screen" className="container py-5">
      <div className="ft_box mx-auto">
        <div className="d-flex align-items-center gap-2 mb-3">
          <img src="/images/logo.svg" alt="" width={28} height={28} />
          <h1 className="h4 m-0">FamilyTree</h1>
        </div>
        <p className="text-muted">Project setup check. Features are built from Phase 0 onwards.</p>
        <ConditionalRender condition={isLoading}>
          <CustomLoader label="Checking services…" />
        </ConditionalRender>
        <ConditionalRender condition={!isLoading}>
          <ul className="list-unstyled m-0">
            <li>Web app: <strong data-testid="status-web">up</strong></li>
            <li>API: <strong data-testid="status-api">{api}</strong></li>
            <li>Database: <strong data-testid="status-db">{db}</strong></li>
          </ul>
        </ConditionalRender>
      </div>
    </div>
  );
};

export default SetupStatus;
