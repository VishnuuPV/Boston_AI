import { Component, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Num } from "../lib/api";
import { fmt, frameUrl, NOT_MEASURED } from "../lib/format";
import type { Loop } from "../lib/agents";
import { UI } from "../lib/explain/ui";
import { Icon } from "./Icon";
import { Info, type Explain } from "./Info";

type Kind = "" | "accent" | "ok" | "bad" | "warn" | "tentative" | "nm" | "mono" | "p1" | "p3" | "p5" | "fast" | "slow";

/** A label. Only states get a box (ok, bad, warn, tentative, nm); ids, counts and reasons are plain text. */
export function Chip({ children, kind = "" }: { children: ReactNode; kind?: Kind }) {
  return <span className={`chip ${kind}`}>{children}</span>;
}

export function LoopTag({ loop }: { loop: Loop }) {
  return <Chip kind={loop}>{loop === "fast" ? "Fast loop" : "Slow loop"}</Chip>;
}

/** Floor-plane global ids (D-066), always marked tentative: joined by position and timing, never by appearance. */
export function GidChips({ ids }: { ids?: string[] }) {
  return <>{(ids ?? []).map((g) => <Chip key={g} kind="tentative"><Info e={UI.gid}>{g}</Info> tentative</Chip>)}</>;
}

/** A show/hide switch with its colour swatches; it doubles as the legend entry for what it switches. */
export function SwatchToggle({ on, label, colors, dashed, onClick }:
  { on: boolean; label: string; colors: string[]; dashed?: boolean; onClick: () => void }) {
  return (
    <button className="btn sm sw" aria-pressed={on} onClick={onClick}>
      {colors.map((c) => <i key={c} className="swatch" style={{ background: c, ...(dashed ? { outline: `1px dashed ${c}` } : {}) }} aria-hidden />)}
      {label}
    </button>
  );
}

export function NM({ text = NOT_MEASURED }: { text?: string }) {
  return <Chip kind="nm">{text}</Chip>;
}

/** A measured value with its unit, or the "not measured" chip. Never a 0 for a missing value. */
export function Val({ v, unit = "", digits = 0, nm }: { v: Num | undefined; unit?: string; digits?: number; nm?: string }) {
  const s = fmt(v, digits);
  if (s === null) return <NM text={nm} />;
  return <span className="mono">{s}{unit && <span className="faint"> {unit}</span>}</span>;
}

export function Verdict({ v }: { v: string | null | undefined }) {
  if (!v) return <Chip>no verdict</Chip>;
  const kind: Kind = v === "supported" ? "ok" : v === "unsupported" ? "bad" : "warn";
  return <Chip kind={kind}><Icon name={v === "supported" ? "check" : v === "unsupported" ? "cross" : "question"} />{v}</Chip>;
}

export function Tentative() {
  return <Chip kind="tentative"><Info e={UI.tentative}>TENTATIVE identity</Info></Chip>;
}

/** Page header: the title, one short sentence, an "i" for the rest. `loop` fills it with that loop's colour (System design). */
export function Hero({ title, info, children, actions, aside, loop }: {
  title: ReactNode; info?: Explain; children?: ReactNode; actions?: ReactNode; aside?: ReactNode; loop?: Loop;
}) {
  return (
    <header className={`hero ${loop ?? ""}`}>
      <div>
        <h1 aria-label={typeof title === "string" ? title : undefined}>{title}{info && <> <Info e={info} /></>}</h1>
        {children && <p>{children}</p>}
      </div>
      {(aside || actions) && <div className="cluster">{aside}{actions}</div>}
    </header>
  );
}

/** Section heading with its "i" and, on the right, whatever belongs to it. */
export function CardHead({ title, info, children }: { title: ReactNode; info?: Explain; children?: ReactNode }) {
  return (
    <div className="headline">
      <h2 aria-label={typeof title === "string" ? title : undefined}>{title}{info && <> <Info e={info} /></>}</h2>
      {children}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, label, small }: {
  tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void; label: string; small?: boolean;
}) {
  return (
    <div className={`tabs ${small ? "small" : ""}`} role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={t.id === value} onClick={() => onChange(t.id)}>{t.label}</button>
      ))}
    </div>
  );
}

/** Side panel on the browser's own <dialog>: it traps focus, closes on Escape and gives focus back to its button. */
export function Drawer({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d || d.open === open) return;
    if (open) d.showModal(); else d.close();
  }, [open]);
  return createPortal(
    <dialog className="drawer" aria-label={title} ref={ref} onClose={onClose}
            onClick={(e) => { if (e.target === ref.current && e.clientX < ref.current.getBoundingClientRect().left) onClose(); }}>
      <header><h2>{title}</h2><button className="btn" onClick={onClose}>Close</button></header>
      {children}
    </dialog>, document.body);
}

/** The line under a figure that says where it came from; "View source" opens the files and conditions behind it. */
export function Source({ summary, children }: { summary: ReactNode; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="source">
      {summary}{children && <>{" "}<button onClick={() => setOpen(true)}>View source</button></>}
      {children && <Drawer open={open} title="Source" onClose={() => setOpen(false)}>{children}</Drawer>}
    </div>
  );
}

export function Loading({ what = "Loading" }: { what?: string }) {
  return <div className="loading" role="status"><span className="cursor" />{what}…</div>;
}

export function ErrorPanel({ error, what, hint }: { error: Error; what?: string; hint?: string }) {
  return (
    <div className="panel-error" role="alert">
      <h3>Something went wrong: {what ?? "this part could not be drawn"}</h3>
      <p><span className="mono">{error.message}</span></p>
      <p className="muted mb-0">Details are in the terminal running <span className="mono">main.py app</span>.
        Nothing here is replaced by a placeholder.{hint ? ` ${hint}` : ""}</p>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><span className="empty-title">{title}</span>{children}</div>;
}

export function Thumb({ camera, frame, have, label }: { camera: string; frame: number | null; have?: number; label?: string }) {
  const ok = frame !== null && have !== undefined && frame < have;
  return (
    <div className="thumb">
      {ok ? <img src={frameUrl(camera, frame!)} alt={`${camera} frame ${frame}`} loading="lazy" />
          : <div className="missing">Frame not extracted<br />(main.py precompute)</div>}
      <span className="tag">{label ?? camera}</span>
    </div>
  );
}

export function Stat({ k, v, unit, digits = 0 }: { k: ReactNode; v: Num | undefined; unit?: string; digits?: number }) {
  const s = fmt(v, digits);
  return (
    <div className="stat">
      {s === null ? <NM /> : <div className="v">{s}{unit && <span className="u">{unit}</span>}</div>}
      <div className="k">{k}</div>
    </div>
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: unknown }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error("screen failed", error, info.componentStack); }
  componentDidUpdate(prev: { resetKey?: unknown }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    return this.state.error ? <ErrorPanel error={this.state.error} what="this screen could not be drawn" /> : this.props.children;
  }
}
