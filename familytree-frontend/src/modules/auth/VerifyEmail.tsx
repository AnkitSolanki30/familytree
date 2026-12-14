import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import CustomLoader from "../../base/Loader/CustomLoader";
import { successNotification } from "../../base/Notifications/Notifications";
import { APP, LOGIN } from "../../constants/RouteUrls";
import { useAppDispatch } from "../../redux/HooksRedux";
import { verifyEmail } from "../../redux/UserModule/Auth/AuthActions";
import { saveSession } from "../../utils/session";

const VerifyEmail = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // links work once; avoid double calls in StrictMode
    started.current = true;
    const run = async () => {
      try {
        const response: any = await dispatch(verifyEmail(params.get("token") || ""));
        if (response?.status === 200) {
          saveSession(response.data.data.token, false);
          successNotification(response?.data?.msg);
          navigate(APP, { replace: true });
        }
      } catch (error) {
        console.error("catch error", error);
        setFailed(true);
      }
    };
    run();
  }, [dispatch, navigate, params]);

  return (
    <AuthLayout>
      {failed ? (
        <>
          <h1 className="h3 m-0">Link not valid</h1>
          <p className="text-muted">This link is not valid or has expired. Sign in with your email to get a new one.</p>
          <Link to={LOGIN} className="btn btn-primary">
            Go to sign in
          </Link>
        </>
      ) : (
        <CustomLoader label="Verifying your email…" />
      )}
    </AuthLayout>
  );
};

export default VerifyEmail;
