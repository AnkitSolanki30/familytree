import { ReactNode } from "react";
import { ConditionalRender } from "../../utils/helpers";

interface Props {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}

/** Page header: title, optional subtitle and right-aligned actions. */
const FormHeaderComponent = ({ title, subtitle, actions }: Props) => (
  <div className="form_header d-flex flex-wrap align-items-center gap-3 mb-4">
    <div>
      <h1 className="h3 m-0">{title}</h1>
      <ConditionalRender condition={subtitle}>
        <div className="text-muted small mt-1">{subtitle}</div>
      </ConditionalRender>
    </div>
    <ConditionalRender condition={actions}>
      <div className="ms-auto d-flex gap-2">{actions}</div>
    </ConditionalRender>
  </div>
);

export default FormHeaderComponent;
