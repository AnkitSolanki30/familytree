import { KeyboardEvent, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PERSON_PROFILE, buildUrl } from "../../constants/RouteUrls";
import { useAppDispatch } from "../../redux/HooksRedux";
import { searchPeople } from "../../redux/UserModule/People/PeopleActions";
import { ConditionalRender } from "../../utils/helpers";

/** Top-bar people search. Ctrl/⌘+K focuses it; arrows + Enter open a profile. */
const GlobalSearch = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const q = text.trim();
    if (!q) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const response: any = await dispatch(searchPeople(q));
        setResults(response?.data?.data || []);
        setActive(0);
      } catch (error) {
        console.error("catch error", error);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [text, dispatch]);

  const go = (id: string) => {
    setText("");
    setResults([]);
    setOpen(false);
    input.current?.blur();
    navigate(buildUrl(PERSON_PROFILE, { personId: id }));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      go(results[active]._id);
    } else if (e.key === "Escape") {
      setOpen(false);
      input.current?.blur();
    }
  };

  const showList = open && text.trim().length > 0;

  return (
    <div className="global_search position-relative">
      <input
        ref={input}
        type="search"
        className="form-control form-control-sm"
        placeholder="Search people  (Ctrl+K)"
        aria-label="Search people"
        role="combobox"
        aria-expanded={showList}
        aria-controls="global_search_list"
        aria-activedescendant={
          showList && results[active] ? `gs_${results[active]._id}` : undefined
        }
        value={text}
        onChange={(e) => setText(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
      />
      <ConditionalRender condition={showList}>
        <ul
          className="search_results list-unstyled"
          id="global_search_list"
          role="listbox"
        >
          <ConditionalRender condition={!results.length}>
            <li className="px-3 py-2 small text-muted">No one found</li>
          </ConditionalRender>
          {results.map((r, i) => (
            <li
              key={r._id}
              id={`gs_${r._id}`}
              role="option"
              aria-selected={i === active}
            >
              <button
                type="button"
                className={i === active ? "active" : ""}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(r._id)}
              >
                <span className="fw-semibold">{r.name}</span>
                <ConditionalRender condition={r.nameUnknown}>
                  <span className="ft_badge red ms-2">Name not known</span>
                </ConditionalRender>
                <span className="small text-muted ms-2">
                  {[
                    r.relationToMe &&
                    r.relationToMe !== "Not related in this tree"
                      ? r.relationToMe
                      : "",
                    r.years,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </ConditionalRender>
    </div>
  );
};

export default GlobalSearch;
