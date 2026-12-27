// Guided tour: dims the page, outlines one element and explains it. The page underneath stays usable, so a presenter can
// press Play or open a pop-up in the middle of a stop. Arrow keys move, Escape ends. If an element is not on the page
// (a run with no incidents, say) the text is shown in the middle instead.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router";
import { useApi, type EventRow } from "../lib/api";
import { glide } from "../lib/motion";
import { useRun } from "../lib/run";
import { tourStops } from "../lib/tour";
import { Icon } from "./Icon";

const PAD = 8, GAP = 16, CARD = 420, WAIT_MS = 4000;
interface Box { left: number; top: number; width: number; height: number }

/** The part of the element that is on screen, below the sticky bar. */
function visibleBox(el: Element): Box {
  const r = el.getBoundingClientRect(), bar = document.querySelector(".topbar")?.getBoundingClientRect().bottom ?? 0;
  const left = Math.max(4, r.left - PAD), top = Math.max(bar + 4, r.top - PAD);
  return { left, top, width: Math.min(innerWidth - 4, r.right + PAD) - left, height: Math.max(0, Math.min(innerHeight - 4, r.bottom + PAD) - top) };
}

function cardAt(b: Box | null, h: number): CSSProperties {
  const w = Math.min(CARD, innerWidth - 24);
  if (!b) return { left: (innerWidth - w) / 2, top: Math.max(12, (innerHeight - h) / 2) };
  const midY = Math.min(Math.max(12, b.top), innerHeight - h - 12), midX = Math.min(Math.max(12, b.left), innerWidth - w - 12);
  if (innerWidth - b.left - b.width >= w + 2 * GAP) return { left: b.left + b.width + GAP, top: midY };
  if (b.left >= w + 2 * GAP) return { left: b.left - w - GAP, top: midY };
  if (innerHeight - b.top - b.height >= h + 2 * GAP) return { left: midX, top: b.top + b.height + GAP };
  if (b.top >= h + 2 * GAP) return { left: midX, top: b.top - h - GAP };
  return { right: 24, bottom: 24 }; // the element fills the screen: sit on its corner
}

export default function Tour({ onEnd }: { onEnd: () => void }) {
  const { api, run } = useRun();
  const nav = useNavigate();
  const events = useApi<EventRow[]>(run ? api("/events") : null);
  const first = events.data?.filter((e) => e.incident_id).reduce<number | null>((m, e) => (m === null ? e.t_start : Math.min(m, e.t_start)), null) ?? null;
  const stops = useMemo(() => tourStops(first), [first]);
  const loaded = useRef(false); // once loaded, a change of run must not restart the stop
  if (!run || events.data || events.error) loaded.current = true;
  const ready = loaded.current;
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [at, setAt] = useState<CSSProperties>({ visibility: "hidden" });
  const hole = useRef<HTMLDivElement>(null), card = useRef<HTMLDivElement>(null), next = useRef<HTMLButtonElement>(null);
  const stop = stops[i], last = i === stops.length - 1;
  const go = useCallback((d: number) => setI((n) => Math.max(0, Math.min(stops.length - 1, n + d))), [stops.length]);

  // Open the stop's page, wait for its element, bring it into view and follow it while the page scrolls or resizes.
  useEffect(() => {
    if (!ready) return;
    if (location.pathname + location.search !== stop.path) nav(stop.path, { viewTransition: true });
    let el: Element | null = null;
    const started = performance.now();
    const measure = () => setBox(el?.isConnected ? visibleBox(el) : null);
    const poll = window.setInterval(() => {
      const found = document.querySelector(`[data-tour="${stop.target}"]`);
      if (found && location.pathname === stop.path.split("?")[0] && found !== el) {
        el = found;
        const r = el.getBoundingClientRect();
        window.scrollTo({ top: Math.max(0, scrollY + r.top - Math.max(90, (innerHeight - r.height) / 2)) });
      }
      if (el || performance.now() - started > WAIT_MS) measure(); // keeps up with content that loads late
    }, 150);
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    next.current?.focus({ preventScroll: true });
    return () => { window.clearInterval(poll); window.removeEventListener("scroll", measure); window.removeEventListener("resize", measure); };
  }, [ready, stop.path, stop.target, nav]);

  const key = box ? `${box.left},${box.top},${box.width},${box.height}` : "none";
  useLayoutEffect(() => {
    if (box) glide(hole.current, { ...box });
    setAt(cardAt(box, card.current?.offsetHeight ?? 260));
  }, [key, i]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (document.querySelector(":popover-open, dialog[open]")) return; // the keys belong to what is open on top
      if (e.key === "Escape") onEnd();
      else if (tag === "INPUT" || tag === "SELECT") return;
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else return;
      e.stopPropagation(); // the camera player also listens for the arrow keys
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [go, onEnd]);

  return (
    <>
      <div ref={hole} className={`tour-hole ${box ? "" : "none"}`} aria-hidden />
      <div ref={card} className="tour-card" role="dialog" aria-label="Guided tour" style={at}>
        <div aria-live="polite"><h2>{stop.title}</h2><p>{stop.text}</p></div>
        <div className="foot">
          <span className="at">{i + 1} of {stops.length}</span>
          <button className="linkish" onClick={onEnd}>End tour</button>
          <button className="btn" onClick={() => go(-1)} disabled={i === 0}><Icon name="left" />Back</button>
          <button ref={next} className="btn primary" onClick={() => (last ? onEnd() : go(1))}>{last ? "Finish" : <>Next<Icon name="right" /></>}</button>
        </div>
      </div>
    </>
  );
}
