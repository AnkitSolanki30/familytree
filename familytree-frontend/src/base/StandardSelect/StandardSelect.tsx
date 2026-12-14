import { useId } from "react";
import { Form } from "react-bootstrap";
import classNames from "classnames";
import { OptionI, ValidationObj } from "../../utils/interface";
import { validationFunctions } from "../../utils/validationsUtils";
import { ConditionalRender } from "../../utils/helpers";

export interface StandardSelectProps {
  label?: string;
  name?: string;
  value: string;
  options: OptionI[];
  onChange: (value: string, name?: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  showError?: boolean;
  validations?: ValidationObj[];
}

/** Native select. onChange receives the VALUE. */
const StandardSelect = ({
  label,
  name,
  value,
  options,
  onChange,
  placeholder,
  className,
  disabled,
  showError,
  validations = [],
}: StandardSelectProps) => {
  const error = showError ? validationFunctions.getFieldError(value, validations) : "";
  // Unique per instance so two forms on one page never share an id (labels stay correct).
  const id = `select_${name || "field"}_${useId().replace(/:/g, "")}`;
  return (
    <Form.Group className={classNames("standard_select", className)} controlId={id}>
      <ConditionalRender condition={label}>
        <Form.Label>{label}</Form.Label>
      </ConditionalRender>
      <Form.Select
        name={name}
        value={value ?? ""}
        disabled={disabled}
        isInvalid={!!error}
        onChange={(e) => onChange(e.target.value, name)}
      >
        <ConditionalRender condition={placeholder}>
          <option value="">{placeholder}</option>
        </ConditionalRender>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Form.Select>
      <Form.Control.Feedback type="invalid">{error}</Form.Control.Feedback>
    </Form.Group>
  );
};

export default StandardSelect;
