import classNames from "classnames";
import "./StatusPill.scss";

export type PillKind = "green" | "red" | "amber" | "blue" | "grey";

const StatusPill = ({ text, kind = "grey" }: { text: string; kind?: PillKind }) => (
  <span className={classNames("status_pill", `status_pill_${kind}`)}>{text}</span>
);

export default StatusPill;
