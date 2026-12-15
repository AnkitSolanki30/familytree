import { useEffect, useRef, useState } from "react";
import CustomLoader from "../../../base/Loader/CustomLoader";
import { TREE_ROLE_LABELS } from "../../../constants/Labels";
import { useAppDispatch } from "../../../redux/HooksRedux";
import { getUser } from "../../../redux/Admin/Users/UsersActions";
import { ConditionalRender, formatDate, formatWhen } from "../../../utils/helpers";

interface Details {
  name: string;
  email: string | null;
  createdAt: string;
  approvedBy: { name: string; email: string } | null;
  trees: Array<{ _id: string; name: string; role: string }>;
  language: string;
  timeZone: string;
  sessionsValidAfter: string | null;
  tempPasswordExpiresAt: string | null;
  mustChangePassword: boolean;
}

const LANGUAGES: Record<string, string> = { en: "English", hi: "Hindi" };

/** Account facts for one person, opened from the users list. No tree contents. */
const UserDetails = ({ userId, onClose }: { userId: string; onClose: () => void }) => {
  const dispatch = useAppDispatch();
  const [data, setData] = useState<Details | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    let active = true;
    dispatch(getUser(userId))
      .then((response: any) => active && setData(response.data.data))
      .catch(() => active && closeRef.current());
    return () => {
      active = false;
    };
  }, [dispatch, userId]);

  return (
    <section className="admin_card user_details" aria-label="User details">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2 className="h6 fw-bold m-0">{data?.name ?? "User details"}</h2>
        <button type="button" className="btn-close" aria-label="Close the details" onClick={onClose} />
      </div>
      <ConditionalRender condition={!data}>
        <CustomLoader />
      </ConditionalRender>
      <ConditionalRender condition={data}>
        <div className="details_grid">
          <div>
            <div className="detail_label">Joined</div>
            {formatDate(data?.createdAt)}
            {data?.approvedBy ? ` (approved by ${data.approvedBy.name})` : ""}
          </div>
          <div>
            <div className="detail_label">Trees</div>
            {data?.trees.length ? data.trees.map((t) => `${t.name} (${TREE_ROLE_LABELS[t.role] ?? t.role})`).join(", ") : "None"}
          </div>
          <div>
            <div className="detail_label">Language · time zone</div>
            {LANGUAGES[data?.language ?? ""] ?? data?.language} · {data?.timeZone}
          </div>
          <div>
            <div className="detail_label">Sessions</div>
            {data?.sessionsValidAfter ? `Signed out everywhere ${formatWhen(data.sessionsValidAfter)}` : "No sign-out by an admin"}
          </div>
          <ConditionalRender condition={data?.mustChangePassword}>
            <div>
              <div className="detail_label">Temporary password</div>
              Works until {formatDate(data?.tempPasswordExpiresAt)}
            </div>
          </ConditionalRender>
        </div>
      </ConditionalRender>
    </section>
  );
};

export default UserDetails;
