import { Spinner } from "react-bootstrap";

const CustomLoader = ({ label = "Loading…" }: { label?: string }) => (
  <div className="custom_loader d-flex align-items-center justify-content-center gap-2 py-5" role="status">
    <Spinner animation="border" size="sm" />
    <span>{label}</span>
  </div>
);

export default CustomLoader;
