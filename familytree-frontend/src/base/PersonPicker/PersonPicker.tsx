import { useEffect, useId, useRef, useState } from "react";
import { Form } from "react-bootstrap";
import { useAppDispatch } from "../../redux/HooksRedux";
import { personOptions } from "../../redux/UserModule/People/PeopleActions";
import { ConditionalRender } from "../../utils/helpers";

export interface PickedPerson {
  _id: string;
  name: string;
  years?: string;
  nameUnknown?: boolean;
}

interface Props {
  label: string;
  value: PickedPerson | null;
  onChange: (person: PickedPerson | null) => void;
  exclude?: string;
  error?: string;
}

/** Type to find someone in this tree. Results come from GET /people/options. */
const PersonPicker = ({ label, value, onChange, exclude, error }: Props) => {
  const dispatch = useAppDispatch();
  const id = `person_picker_${useId().replace(/:/g, "")}`;
  const [text, setText] = useState("");
  const [results, setResults] = useState<PickedPerson[]>([]);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const response: any = await dispatch(personOptions(text, exclude));
        setResults(response?.data?.data || []);
      } catch (error) {
        console.error("catch error", error);
      }
    }, 250);
    return () => clearTimeout(timer.current);
  }, [text, open, exclude, dispatch]);

  if (value) {
    return (
      <div className="person_picker">
        <div className="form-label">{label}</div>
        <div className="picked d-flex align-items-center gap-2">
          <span className="fw-semibold">{value.name}</span>
          <span className="small text-muted">{value.years}</span>
          <button
            type="button"
            className="btn btn-link btn-sm ms-auto"
            onClick={() => onChange(null)}
          >
            Change
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="person_picker position-relative">
      <Form.Label htmlFor={id}>{label}</Form.Label>
      <Form.Control
        id={id}
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls={`${id}_list`}
        placeholder="Type a name"
        value={text}
        isInvalid={!!error}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => setText(e.target.value)}
      />
      <Form.Control.Feedback type="invalid">{error}</Form.Control.Feedback>
      <ConditionalRender condition={open && results.length > 0}>
        <ul
          className="picker_list list-unstyled"
          id={`${id}_list`}
          role="listbox"
        >
          {results.map((r) => (
            <li key={r._id} role="option" aria-selected={false}>
              <button
                type="button"
                className="picker_option"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(r);
                  setOpen(false);
                }}
              >
                <span>{r.name}</span>
                <ConditionalRender condition={r.nameUnknown}>
                  <span className="ft_badge red ms-2">Name not known</span>
                </ConditionalRender>
                <span className="small text-muted ms-2">{r.years}</span>
              </button>
            </li>
          ))}
        </ul>
      </ConditionalRender>
    </div>
  );
};

export default PersonPicker;
