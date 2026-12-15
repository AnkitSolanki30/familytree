import StandardButton from "../StandardButton/StandardButton";
import { ConditionalRender } from "../../utils/helpers";

/** Previous / Next for paged lists. Hidden when everything fits on one page. */
const Pager = ({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (page: number) => void }) => (
  <ConditionalRender condition={totalPages > 1}>
    <div className="d-flex justify-content-end align-items-center gap-2">
      <StandardButton label="Previous" variant="outline-secondary" disabled={page <= 1} onClick={() => onChange(page - 1)} />
      <span className="small text-muted">
        Page {page} of {totalPages}
      </span>
      <StandardButton label="Next" variant="outline-secondary" disabled={page >= totalPages} onClick={() => onChange(page + 1)} />
    </div>
  </ConditionalRender>
);

export default Pager;
