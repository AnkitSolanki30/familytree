import classNames from "classnames";
import { OptionI } from "../../utils/interface";

interface Props {
  label: string;
  name: string;
  value: string;
  options: OptionI[];
  onChange: (value: string, name?: string) => void;
  className?: string;
  error?: string;
}

/** A row of pill buttons that behaves like a radio group (arrow keys, one selected). */
const StandardRadioChips = ({ label, name, value, options, onChange, className, error }: Props) => (
  <div className={classNames("standard_radio_chips", className)}>
    <div className="form-label" id={`${name}_label`}>
      {label}
    </div>
    <div role="radiogroup" aria-labelledby={`${name}_label`} className="d-flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={classNames("chip", { active: value === o.value })}
          onClick={() => onChange(o.value, name)}
        >
          {o.label}
        </button>
      ))}
    </div>
    {error ? <div className="invalid-feedback d-block">{error}</div> : null}
  </div>
);

export default StandardRadioChips;
