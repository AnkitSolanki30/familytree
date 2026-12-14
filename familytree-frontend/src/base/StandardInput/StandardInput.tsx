import { useId } from "react";
import { Form } from "react-bootstrap";
import classNames from "classnames";
import { ValidationObj } from "../../utils/interface";
import { validationFunctions } from "../../utils/validationsUtils";
import { ConditionalRender } from "../../utils/helpers";

export interface StandardInputProps {
  label?: string;
  name?: string;
  type?: string;
  placeholder?: string;
  value: string;
  onChange: (value: string, name?: string) => void;
  className?: string;
  disabled?: boolean;
  showError?: boolean;
  validations?: ValidationObj[];
  autoFocus?: boolean;
  /** id of a <datalist> with suggestions */
  list?: string;
  maxLength?: number;
}

/** Text input. onChange receives the VALUE, not the event. */
const StandardInput = ({
  label,
  name,
  type = "text",
  placeholder,
  value,
  onChange,
  className,
  disabled,
  showError,
  validations = [],
  autoFocus,
  list,
  maxLength,
}: StandardInputProps) => {
  const error = showError ? validationFunctions.getFieldError(value, validations) : "";
  // Unique per instance so two forms on one page never share an id (labels stay correct).
  const id = `input_${name || "field"}_${useId().replace(/:/g, "")}`;
  return (
    <Form.Group className={classNames("standard_input", className)} controlId={id}>
      <ConditionalRender condition={label}>
        <Form.Label>{label}</Form.Label>
      </ConditionalRender>
      <Form.Control
        type={type}
        name={name}
        placeholder={placeholder}
        value={value ?? ""}
        disabled={disabled}
        autoFocus={autoFocus}
        list={list}
        maxLength={maxLength}
        isInvalid={!!error}
        onChange={(e) => onChange(e.target.value, name)}
      />
      <Form.Control.Feedback type="invalid">{error}</Form.Control.Feedback>
    </Form.Group>
  );
};

export default StandardInput;
