// Explanations on demand (Step 8, D-069). An "i" button, or a dotted-underlined term, opens a small panel: one or two
// plain sentences first, then "Technical detail" for whoever wants it. It uses the browser's own popover, so a card
// cannot clip it, Escape and a click outside close it, and it works by keyboard and touch.
// The texts live in lib/explain/. Honesty labels (mode, TENTATIVE, not measured, CALCULATED) never go in here.
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

export interface Explain { title: string; plain: ReactNode; detail?: ReactNode }

const WIDTH = 400, EDGE = 12, GAP = 10;

/** A button and the panel it opens. The panel is placed from the button before it is shown, on the side with room. */
export function Pop({ className, label, name, trigger, children }: { className: string; label?: string; name?: string; trigger: ReactNode; children: ReactNode }) {
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<CSSProperties>({});
  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const w = Math.min(WIDTH, innerWidth - 2 * EDGE), x = r.left + r.width / 2;
    const left = Math.max(EDGE, Math.min(x - 28, innerWidth - w - EDGE));
    const below = innerHeight - r.bottom >= 320 || innerHeight - r.bottom >= r.top;
    const room = (below ? innerHeight - r.bottom : r.top) - GAP - EDGE;
    setAt({ left, maxHeight: Math.min(560, room), transformOrigin: `${x - left}px ${below ? "0" : "100%"}`,
      ...(below ? { top: r.bottom + GAP } : { bottom: innerHeight - r.top + GAP }) });
  }, []);
  useEffect(() => {
    if (!open) return;
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    return () => { window.removeEventListener("scroll", place); window.removeEventListener("resize", place); };
  }, [open, place]);
  return (
    <>
      <button ref={btn} type="button" className={className} popoverTarget={id} aria-expanded={open} aria-label={label}
              onClick={(e) => e.stopPropagation()}>{trigger}</button>
      {createPortal(
        <div id={id} popover="auto" className="pop" role="region" aria-label={name ?? label} style={at}
             onBeforeToggle={(e) => { if (e.newState === "open") place(); setOpen(e.newState === "open"); }}>
          {children}
        </div>, document.body)}
    </>
  );
}

/** <Info e={X.y} /> draws the "i"; <Info e={X.y}>word</Info> makes the word itself the trigger. */
export function Info({ e, children }: { e: Explain; children?: ReactNode }) {
  return (
    <Pop className={children ? "term" : "info"} name={e.title} label={children ? undefined : `About: ${e.title}`} trigger={children ?? "i"}>
      <h4>{e.title}</h4>
      <div>{typeof e.plain === "string" ? <p>{e.plain}</p> : e.plain}</div>
      {e.detail && <details><summary>Technical detail</summary>{typeof e.detail === "string" ? <p>{e.detail}</p> : e.detail}</details>}
    </Pop>
  );
}
