import {
  KeyboardEvent,
  PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import classNames from "classnames";
import {
  CARD_H,
  CARD_W,
  centerOn,
  fitToView,
  layoutTree,
} from "../../utils/treeLayout";
import { GENDER_CLASS } from "../../utils/personUtils";
import "./TreeCanvas.scss";

export interface TreeViewData {
  focusId: string | null;
  mode: "family" | "pedigree" | "descendants" | "immediate";
  /** Generations shown, and how many the whole tree has. */
  generations?: number;
  totalGenerations?: number;
  roots: string[];
  nodes: Array<{
    _id: string;
    name: string;
    initials: string;
    years: string;
    gender: string;
    isLiving: boolean;
    isSelf: boolean;
    isPlaceholder: boolean;
    nameUnknown?: boolean;
    generation: number;
  }>;
  parentChild: Array<{
    _id?: string;
    parent: string;
    child: string;
    type: string;
  }>;
  partnerships: Array<{
    _id?: string;
    partners: string[];
    status: string;
    order?: number;
  }>;
  unconnected: Array<{
    _id: string;
    name: string;
    years: string;
    nameUnknown?: boolean;
  }>;
  /** Family friends: shown beside the tree, never in it. */
  friends?: Array<{
    _id: string;
    name: string;
    years: string;
    nameUnknown?: boolean;
    friendOf: Array<{ _id: string; name: string }>;
  }>;
  total: number;
}

interface Props {
  data: TreeViewData;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  onOpen?: (id: string) => void;
  /** Pan and zoom with mouse, wheel and buttons. Off for small previews. */
  interactive?: boolean;
  height?: number | string;
  /** Changes when the caller wants the view re-fitted (e.g. a zoom-to-fit button). */
  fitSignal?: number;
  zoomSignal?: { step: number; at: number };
  label?: string;
}

/**
 * Draws a tree-view payload: absolutely positioned cards + one SVG for lines inside a transformed layer.
 * Layout is computed once per payload (never while panning).
 */
const TreeCanvas = ({
  data,
  selectedId,
  onSelect,
  onOpen,
  interactive = true,
  height = 560,
  fitSignal = 0,
  zoomSignal,
  label = "Family tree",
}: Props) => {
  const viewport = useRef<HTMLDivElement>(null);
  const layout = useMemo(() => layoutTree(data as any), [data]);
  const byId = useMemo(
    () => new Map(data.nodes.map((n) => [n._id, n])),
    [data],
  );
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const drag = useRef<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    moved: boolean;
  } | null>(null);

  const fit = useCallback(() => {
    const el = viewport.current;
    if (!el) return;
    const w = el.clientWidth || 800;
    const h = el.clientHeight || 500;
    const focusCard = layout.cards.find((c) => c.id === data.focusId);
    const fitted = fitToView(layout, w, h);
    // Large trees open centred on the focus person at a readable size.
    if (focusCard && fitted.scale < 0.6) {
      const scale = 0.8;
      setView({ scale, ...centerOn(focusCard, scale, w, h) });
    } else setView(fitted);
  }, [layout, data.focusId]);

  useEffect(() => {
    fit();
  }, [fit, fitSignal]);

  useEffect(() => {
    if (!zoomSignal) return;
    const el = viewport.current;
    const w = el?.clientWidth || 800;
    const h = el?.clientHeight || 500;
    setView((v) =>
      zoomAround(
        v,
        v.scale * (zoomSignal.step > 0 ? 1.2 : 1 / 1.2),
        w / 2,
        h / 2,
      ),
    );
  }, [zoomSignal]);

  /**
   * Mouse wheel / trackpad:
   * - scroll (and shift + scroll, two-finger swipe) moves around the tree;
   * - Ctrl/⌘ + scroll, or a trackpad pinch (sent as Ctrl + wheel), zooms around the pointer.
   * Added as a native listener so the page itself neither scrolls nor zooms while over the tree.
   */
  useEffect(() => {
    const el = viewport.current;
    if (!el || !interactive) return;
    const onWheel = (e: globalThis.WheelEvent) => {
      e.preventDefault();
      const unit =
        e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;
      if (e.ctrlKey || e.metaKey) {
        const rect = el.getBoundingClientRect();
        const factor = Math.min(1.5, Math.max(1 / 1.5, Math.exp(-dy * 0.002)));
        setView((v) =>
          zoomAround(
            v,
            v.scale * factor,
            e.clientX - rect.left,
            e.clientY - rect.top,
          ),
        );
        return;
      }
      // Shift + wheel on a mouse scrolls sideways.
      const moveX = e.shiftKey && !dx ? dy : dx;
      const moveY = e.shiftKey && !dx ? 0 : dy;
      setView((v) => ({ ...v, x: v.x - moveX, y: v.y - moveY }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [interactive]);
  const onPointerDown = (e: PointerEvent) => {
    if (!interactive || e.button !== 0) return;
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      vx: view.x,
      vy: view.y,
      moved: false,
    };
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
    if (d.moved) setView((v) => ({ ...v, x: d.vx + dx, y: d.vy + dy }));
  };
  const endDrag = () => {
    setTimeout(() => (drag.current = null), 0);
  };
  const onKey = (e: KeyboardEvent) => {
    if (!interactive) return;
    const step = 60;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    if (moves[e.key]) {
      e.preventDefault();
      setView((v) => ({
        ...v,
        x: v.x + moves[e.key][0],
        y: v.y + moves[e.key][1],
      }));
    }
  };

  const click = (id: string) => {
    if (drag.current?.moved) return;
    onSelect?.(id);
  };

  return (
    <div
      ref={viewport}
      className={classNames("tree_canvas", { interactive })}
      style={{ height }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerLeave={endDrag}
      onKeyDown={onKey}
      tabIndex={interactive ? 0 : -1}
      role="region"
      aria-label={label}
    >
      <div
        className="tree_layer"
        style={{
          width: layout.width,
          height: layout.height,
          transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
        }}
      >
        <svg
          width={layout.width}
          height={layout.height}
          className="tree_lines"
          aria-hidden="true"
        >
          {layout.lines.map((l, i) => (
            <line
              key={i}
              x1={l.x1}
              y1={l.y1}
              x2={l.x2}
              y2={l.y2}
              className={classNames("tree_line", l.kind, { dashed: l.dashed })}
            />
          ))}
        </svg>
        {layout.cards.map((c) => {
          const n = byId.get(c.id);
          if (!n) return null;
          return (
            <button
              type="button"
              key={c.id}
              className={classNames("person_card", GENDER_CLASS[n.gender], {
                selected: selectedId === c.id,
                focus: data.focusId === c.id,
                deceased: !n.isLiving,
                placeholder: n.isPlaceholder,
                name_unknown: n.nameUnknown,
                me: n.isSelf,
              })}
              style={{ left: c.x, top: c.y, width: CARD_W, height: CARD_H }}
              onClick={() => click(c.id)}
              onDoubleClick={() => onOpen?.(c.id)}
              aria-label={`${n.name}${n.years ? `, ${n.years}` : ""}${n.isSelf ? ", you" : ""}${n.nameUnknown ? ", name not known" : ""}`}
              aria-pressed={selectedId === c.id}
              data-testid={`tree-card-${c.id}`}
              tabIndex={interactive ? 0 : -1}
            >
              <span className="card_avatar" aria-hidden="true">
                {n.initials || "?"}
              </span>
              <span className="card_text">
                <span className="card_name">{n.name}</span>
                <span className="card_years">
                  {n.isSelf ? "You" : n.years || " "}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

function zoomAround(
  v: { scale: number; x: number; y: number },
  nextScale: number,
  px: number,
  py: number,
) {
  const scale = Math.min(2, Math.max(0.2, nextScale));
  const ratio = scale / v.scale;
  return { scale, x: px - (px - v.x) * ratio, y: py - (py - v.y) * ratio };
}

export default TreeCanvas;
