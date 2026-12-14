import { useId } from "react";
import { Form } from "react-bootstrap";

export interface StandardCheckboxProps {
  label: string;
  name?: string;
  checked: boolean;
  onChange: (checked: boolean, name?: string) => void;
  className?: string;
  disabled?: boolean;
}

const StandardCheckbox = ({ label, name, checked, onChange, className, disabled }: StandardCheckboxProps) => {
  const uid = useId().replace(/:/g, "");
  return (
  <Form.Check
    type="checkbox"
    id={`check_${name || "field"}_${uid}`}
    label={label}
    name={name}
    checked={checked}
    disabled={disabled}
    className={className}
    onChange={(e) => onChange(e.target.checked, name)}
  />
  );
};

export default StandardCheckbox;
