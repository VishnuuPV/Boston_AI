// Section 5, Triage: where every candidate of the run went. A small flow chart from the stored routing decisions
// (first decision per event, then what happened to each one sent), the sends against the answers over wall time,
// and the per-priority table from the run's routing log. Counts only.
import { useMemo } from "react";
import type { How } from "../lib/api";
import { StepLines, useWidth } from "../charts/charts";
import { Info } from "../components/Info";
import { CardHead, Chip, Empty } from "../components/ui";
import { DESIGN } from "../lib/explain/design-events";
import { UI } from "../lib/explain/ui";
import { reasonText } from "../lib/format";
import { useRun } from "../lib/run";

const COLOR = (k: string) => k === "answered" || k === "verified" ? "var(--verified)" : k.startsWith("sent_") ? "var(--slow)"
  : k === "reasoner_saturated" || k === "evicted_lowest_priority" || k === "failed" ? "var(--alert)" : "var(--faint)";

interface Seg { key: string; n: number; color: string; parent?: string }

function Flow({ t }: { t: How["triage"] }) {
  const [box, W] = useWidth();
  const cols: Seg[][] = useMemo(() => {
    const first = Object.entries(t.first).sort((a, b) => (a[0].startsWith("sent_") ? -1 : 0) - (b[0].startsWith("sent_") ? -1 : 0) || b[1] - a[1]);
    const after = Object.entries(t.after_send).sort((a, b) => (a[0] === "answered" ? -1 : 0) - (b[0] === "answered" ? -1 : 0) || b[1] - a[1]);
    const sentKey = first.find(([k]) => k.startsWith("sent_"))?.[0];
    return [
      [{ key: "candidates", n: t.candidates, color: "var(--series-4)" }],
      first.map(([k, n]) => ({ key: k, n, color: COLOR(k), parent: "candidates" })),
      after.map(([k, n]) => ({ key: k, n, color: COLOR(k), parent: sentKey })),
      t.verified ? [{ key: "verified", n: t.verified, color: "var(--verified)", parent: "answered" }] : [],
    ];
  }, [t]);
  const H = 420, top = 30, gap = 14, bw = 22;
  const colX = (i: number) => 24 + i * ((W - 260) / 3);
  const scale = (H - top - 20 - gap * 4) / Math.max(1, t.candidates);
  const layout = new Map<string, { x: number; y: number; h: number; used: number }>();
  cols.forEach((col, i) => {
    let y = top;
    for (const s of col) {
      const p = s.parent ? layout.get(s.parent) : undefined;
      if (p && i > 0 && y < p.y) y = p.y; // children start level with their parent
      layout.set(s.key, { x: colX(i), y, h: Math.max(3, s.n * scale), used: 0 });
      y += Math.max(3, s.n * scale) + gap;
    }
  });
  const bands = cols.flatMap((col) => col.filter((s) => s.parent && layout.has(s.parent)).map((s) => {
    const p = layout.get(s.parent!)!, c = layout.get(s.key)!;
    const h = Math.max(3, s.n * scale), y0 = p.y + p.used;
    p.used += h;
    const x0 = p.x + bw, x1 = c.x, mx = (x0 + x1) / 2;
    return <path key={s.key} d={`M${x0},${y0} C${mx},${y0} ${mx},${c.y} ${x1},${c.y} L${x1},${c.y + h} C${mx},${c.y + h} ${mx},${y0 + h} ${x0},${y0 + h} Z`}
                 fill={s.color} opacity={0.22} />;
  }));
  return (
    <div ref={box}><svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Where every candidate went">
      {["Every event candidate", "The Router's first decision", "After it was sent", "Verifier"].map((l, i) =>
        <text key={l} className="title" x={colX(i)} y={14}>{l}</text>)}
      {bands}
      {cols.flat().map((s) => {
        const L = layout.get(s.key)!;
        return (
          <g key={s.key}>
            <rect x={L.x} y={L.y} width={bw} height={L.h} fill={s.color} />
            <text x={L.x + bw + 8} y={L.y + Math.min(L.h, 30) / 2 + 5} style={{ fill: "var(--text)" }}>
              <tspan style={{ fontWeight: 800 }}>{s.n}</tspan> {s.key === "candidates" ? "candidates" : s.key === "verified" ? "verified" : reasonText(s.key)}
            </text>
          </g>
        );
      })}
    </svg></div>
  );
}

export default function Triage({ how }: { how: How }) {
  const { run } = useRun();
  const t = how.triage;
  if (!t.candidates) return <Empty title="No candidates">This run stored no event candidates.</Empty>;
  const a = t.arrival;
  const lastSent = a.sent[a.sent.length - 1], lastAns = a.answered[a.answered.length - 1];
  return (
    <div className="grid">
      <div className="card">
        <CardHead title="Where every candidate went" info={DESIGN.flow}><Chip kind="ok">MEASURED</Chip></CardHead>
        <Flow t={t} />
        {run?.recorded_answers && <p className="mt-3 mb-0">No model called: the answers in this run are replayed from a recording.</p>}
        <p className="source">{t.candidates.toLocaleString("en-US")} stored events; {t.source}</p>
      </div>
      <div className="grid g2">
        <div className="card">
          <CardHead title="Sent against answered" info={DESIGN.arrival} />
          {lastSent ? <>
            <StepLines linear xLabel="wall seconds since the first send" yLabel="events, cumulative" series={[
              { name: "sent", color: "var(--slow)", points: a.sent },
              { name: "answered", color: "var(--verified)", points: a.answered },
              { name: "refused or pushed out", color: "var(--alert)", points: a.dropped },
            ]} />
            <p className="mt-3 mb-0">The Router had sent {lastSent[1]} by {lastSent[0].toFixed(1)} s. {lastAns
              ? `${lastAns[1]} had been answered by ${lastAns[0].toFixed(1)} s.` : "None was answered."}</p>
          </> : <p className="muted">Nothing was sent to a model in this run.</p>}
          <p className="source">{a.clock}</p>
        </div>
        <div className="card">
          <CardHead title="By priority" info={DESIGN.byPriority} />
          {t.priority.length ? <div className="table-wrap"><table className="t">
            <thead><tr><th><Info e={UI.priority}>priority</Info></th><th className="num">sent</th><th className="num">answered</th></tr></thead>
            <tbody>{t.priority.map((p) => (
              <tr key={p.priority}><td><Chip kind={p.priority <= 1 ? "p1" : p.priority <= 3 ? "p3" : "p5"}>P{p.priority}</Chip></td>
                <td className="num">{p.sent}</td><td className="num">{p.answered} of {p.sent}</td></tr>))}</tbody>
          </table></div> : <p className="muted">The run's routing log holds no sent request.</p>}
          <p className="source">run_artifacts.routing_log, distinct events per priority</p>
        </div>
      </div>
    </div>
  );
}
