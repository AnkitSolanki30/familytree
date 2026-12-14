import { useId } from "react";
import { Form } from "react-bootstrap";
import classNames from "classnames";
import { ACCURACY_OPTIONS, DateFormValue, MONTHS } from "../../utils/personUtils";
import { ConditionalRender } from "../../utils/helpers";

interface Props {
  label: string;
  name: string;
  value: DateFormValue;
  onChange: (value: DateFormValue, name?: string) => void;
  error?: string;
  className?: string;
}

const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1));

/** Day / month / year (any part may be empty) + how sure we are. "Between" shows a second date. */
const StandardDateInput = ({ label, name, value, onChange, error, className }: Props) => {
  const id = `${name}_${useId().replace(/:/g, "")}`;
  const set = (key: keyof DateFormValue) => (v: string) => onChange({ ...value, [key]: v }, name);
  const parts = (prefix: "" | "to") => {
    const k = (p: string) => (prefix ? `to${p[0].toUpperCase()}${p.slice(1)}` : p) as keyof DateFormValue;
    const suffix = prefix ? " (to)" : "";
    return (
      <>
        <Form.Select aria-label={`${label} day${suffix}`} value={value[k("day")]} onChange={(e) => set(k("day"))(e.target.value)} className="date_day" isInvalid={!!error}>
          <option value="">Day</option>
          {DAYS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </Form.Select>
        <Form.Select aria-label={`${label} month${suffix}`} value={value[k("month")]} onChange={(e) => set(k("month"))(e.target.value)} className="date_month" isInvalid={!!error}>
          <option value="">Month</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={String(i + 1)}>
              {m}
            </option>
          ))}
        </Form.Select>
        <Form.Control
          aria-label={`${label} year${suffix}`}
          inputMode="numeric"
          placeholder="Year"
          maxLength={4}
          value={value[k("year")]}
          onChange={(e) => set(k("year"))(e.target.value.replace(/\D/g, ""))}
          className="date_year"
          isInvalid={!!error}
        />
      </>
    );
  };
  return (
    <fieldset className={classNames("standard_date_input", className)} aria-describedby={error ? `${id}_error` : undefined}>
      <legend className="form-label">{label}</legend>
      <div className="d-flex gap-2 flex-wrap align-items-center">
        <Form.Select aria-label={`${label} accuracy`} value={value.accuracy} onChange={(e) => set("accuracy")(e.target.value)} className="date_accuracy">
          {ACCURACY_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Form.Select>
        {parts("")}
      </div>
      <ConditionalRender condition={value.accuracy === "between"}>
        <div className="d-flex gap-2 flex-wrap align-items-center mt-2">
          <span className="small text-muted date_and">and</span>
          {parts("to")}
        </div>
      </ConditionalRender>
      <ConditionalRender condition={error}>
        <div className="invalid-feedback d-block" id={`${id}_error`}>
          {error}
        </div>
      </ConditionalRender>
    </fieldset>
  );
};

export default StandardDateInput;
