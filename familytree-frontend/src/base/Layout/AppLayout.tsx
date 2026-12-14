import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import Topbar from "./Topbar";
import Sidebar from "./Sidebar";
import CustomLoader from "../Loader/CustomLoader";
import { HOME, ONBOARDING } from "../../constants/RouteUrls";
import { useAppDispatch } from "../../redux/HooksRedux";
import { loadSession } from "../../redux/CommonAPI/CommonActions";
import "./Layout.scss";

/** Signed-in frame: loads the session, then shows top bar + side menu around the page. */
const AppLayout = () => {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const currentTree = useSelector((state: any) => state.common.currentTree);
  const user = useSelector((state: any) => state.common.userProfile);
  const [isLoading, setIsLoading] = useState(true);
  // Set once after sign-in when an unfinished onboarding should be resumed.
  const [resume, setResume] = useState(false);

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      try {
        const session: any = await dispatch(loadSession());
        const ob = session?.user?.onboarding;
        if (session?.hasTree && ob && !ob.completed && ob.treeId && ob.step >= 1) setResume(true);
      } catch (error) {
        console.error("catch error", error);
      } finally {
        setIsLoading(false);
      }
    };
    load();
    // Loaded once per sign-in; tree switches call loadSession themselves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onOnboarding = location.pathname.startsWith(ONBOARDING);
  useEffect(() => {
    if (onOnboarding && resume) setResume(false);
  }, [onOnboarding, resume]);

  if (isLoading) return <CustomLoader label="Loading your family tree…" />;

  // Where to go is decided from the current state (not from the order of async events).
  // The wizard may stay open after the first tree exists, until onboarding for that tree is finished.
  const wizardOpen = !!currentTree && !user?.onboarding?.completed && String(user?.onboarding?.treeId || "") === String(currentTree._id);
  if (!currentTree && !onOnboarding) return <Navigate to={ONBOARDING} replace />;
  if (currentTree && onOnboarding && !wizardOpen) return <Navigate to={HOME} replace />;
  if (resume && wizardOpen && !onOnboarding) return <Navigate to={ONBOARDING} replace />;

  // Onboarding uses the whole screen.
  if (onOnboarding) {
    return (
      <div className="app_fullscreen">
        <Outlet />
      </div>
    );
  }

  return (
    <div className="app_layout">
      <Topbar />
      <div className="app_body">
        <Sidebar />
        <main className="app_main" id="main_content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
