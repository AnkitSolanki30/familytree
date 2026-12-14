import { useId } from "react";
import { Form } from "react-bootstrap";
import classNames from "classnames";
import { ValidationObj } from "../../utils/interface";
import { validationFunctions } from "../../utils/validationsUtils";
import { ConditionalRender } from "../../utils/helpers";

interface Props {
  label?: string;
  name?: string;
  value: string;
  onChange: (value: string, name?: string) => void;
  rows?: number;
  placeholder?: string;
  className?: string;
  showError?: boolean;
  validations?: ValidationObj[];
}

/** Multi-line text. onChange receives the VALUE. */
const StandardTextarea = ({ label, name, value, onChange, rows = 3, placeholder, className, showError, validations = [] }: Props) => {
  const error = showError ? validationFunctions.getFieldError(value, validations) : "";
  const id = `textarea_${name || "field"}_${useId().replace(/:/g, "")}`;
  return (
    <Form.Group className={classNames("standard_textarea", className)} controlId={id}>
      <ConditionalRender condition={label}>
        <Form.Label>{label}</Form.Label>
      </ConditionalRender>
      <Form.Control
        as="textarea"
        rows={rows}
        name={name}
        placeholder={placeholder}
        value={value ?? ""}
        isInvalid={!!error}
        onChange={(e) => onChange(e.target.value, name)}
      />
      <Form.Control.Feedback type="invalid">{error}</Form.Control.Feedback>
    </Form.Group>
  );
};

export default StandardTextarea;
