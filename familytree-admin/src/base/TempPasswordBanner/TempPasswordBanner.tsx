import { useState } from "react";
import StandardButton from "../StandardButton/StandardButton";
import { formatDate } from "../../utils/helpers";
import "./TempPasswordBanner.scss";

interface Props {
  title: string;
  tempPassword: string;
  expiresAt: string;
  onClose: () => void;
}

/** Shows a temporary password once, with Copy. The parent drops it on close; it is never stored. */
const TempPasswordBanner = ({ title, tempPassword, expiresAt, onClose }: Props) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(tempPassword);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="temp_password_banner" role="status">
      <div className="flex-grow-1">
        <div className="fw-bold">{title}</div>
        <div className="small mt-1">
          Share this temporary password with them. It is shown only once and works until {formatDate(expiresAt)}.
        </div>
      </div>
      <div className="d-flex align-items-center gap-2">
        <code className="temp_password" data-testid="temp-password">
          {tempPassword}
        </code>
        <StandardButton label={copied ? "Copied" : "Copy"} onClick={copy} />
        <button type="button" className="btn-close" aria-label="Hide the temporary password" onClick={onClose} />
      </div>
    </div>
  );
};

export default TempPasswordBanner;
