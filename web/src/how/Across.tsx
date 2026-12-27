// Section 8, Across cameras: each camera tracks on its own, so a person walking from one view to another gets a new
// track id. The correlator links a departure on some cameras to an arrival on others when the walk between them is
// plausible, one-to-one. The link is always TENTATIVE: nothing compares how the people look.
import { useState } from "react";
import { Link } from "react-router";
import { useApi, type HowCorrelation, type MapData, type Score } from "../lib/api";
import { ACROSS, linkRules, siteMap } from "../lib/explain/design-answers";
import { EVALUATION } from "../lib/explain/evaluation";
import { useRun } from "../lib/run";
import { Legend, SiteMap, useWidth } from "../charts/charts";
import { Info } from "../components/Info";
import { CardHead, Empty, ErrorPanel, Loading, NM, Tentative } from "../components/ui";

function TransitWindow({ c, pick, onPick }: { c: HowCorrelation; pick: string | null; onPick: (id: string) => void }) {
  const [box, W] = useWidth();
  const H = 340, m = { l: 56, r: 20, t: 22, b: 40 };
  const k = c.config;
  const pts = c.incidents.filter((i) => i.gap_s !== null && i.distance !== null);
  const gmax = Math.max(4, ...pts.map((p) => p.gap_s!)) * 1.15;
  const dmax = Math.max(k.speed_max_mps * gmax + k.slack_m, ...pts.map((p) => p.distance!)) * 1.05;
  const gmin = -k.window_s;
  const x = (g: number) => m.l + ((g - gmin) / (gmax - gmin)) * (W - m.l - m.r);
  const y = (d: number) => H - m.b - (d / dmax) * (H - m.t - m.b);
  // plausible: speed_min * gap - slack <= distance <= speed_max * max(gap, 0) + slack, and gap >= -window
  const N = 40, gs = Array.from({ length: N + 1 }, (_, i) => gmin + (i / N) * (gmax - gmin));
  const hi = gs.map((g) => [g, Math.min(dmax, k.speed_max_mps * Math.max(g, 0) + k.slack_m)]);
  const lo = gs.map((g) => [g, Math.max(0, k.speed_min_mps * g - k.slack_m)]).reverse();
  const band = [...hi, ...lo].map(([g, d]) => `${x(g)},${y(d)}`).join(" ");
  const xt = Array.from({ length: Math.floor(gmax / 2) + 2 }, (_, i) => i * 2 - 2).filter((v) => v >= gmin && v <= gmax);
  return (
    <div ref={box}><svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Transit window: gap against ground distance">
      <polygon points={band} fill="var(--verified)" fillOpacity={0.12} stroke="var(--verified)" strokeDasharray="6 6" />
      <line x1={x(0)} x2={x(0)} y1={m.t} y2={H - m.b} stroke="var(--line-strong)" />
      {xt.map((t) => <text key={t} x={x(t)} y={H - 18} textAnchor="middle">{t}</text>)}
      {[0, 0.25, 0.5, 0.75, 1].map((f) => <text key={f} x={m.l - 8} y={y(f * dmax) + 4} textAnchor="end">{(f * dmax).toFixed(0)}</text>)}
      <text className="title" x={m.l} y={12}>ground distance (calibration units)</text>
      <text className="title" x={W - m.r} y={H - 2} textAnchor="end">gap: arrival minus departure, s</text>
      {pts.map((p) => (
        <g key={p.incident_id} onClick={() => onPick(p.incident_id)} style={{ cursor: "pointer" }} role="button" tabIndex={0}
           aria-label={`incident: gap ${p.gap_s} s, distance ${p.distance}`} onKeyDown={(e) => e.key === "Enter" && onPick(p.incident_id)}>
          <circle cx={x(p.gap_s!)} cy={y(p.distance!)} r={pick === p.incident_id ? 10 : 7} fill="var(--tentative)" stroke={pick === p.incident_id ? "var(--text)" : "var(--surface)"} strokeWidth={2} />
        </g>))}
    </svg></div>
  );
}

export default function Across() {
  const { api } = useRun();
  const map = useApi<MapData>(api("/map"));
  const corr = useApi<HowCorrelation>(api("/how/correlation"));
  const score = useApi<Score | null>("/api/reports/score");
  const [pick, setPick] = useState<string | null>(null);
  if (map.error || corr.error) return <ErrorPanel error={(map.error ?? corr.error)!} />;
  if (!map.data || !corr.data) return <Loading />;
  const c = corr.data, k = c.config, sc = score.data;
  const sel = c.incidents.find((i) => i.incident_id === pick) ?? c.incidents[0];

  return (
    <div className="grid">
      <div className="split">
        <div className="card">
          <CardHead title="The site, from above" info={siteMap(map.data)}><Tentative /></CardHead>
          <Legend items={[{ label: map.data.global_tracks ? "person, and floor paths with a G number" : "person", color: "var(--series-1)" }, { label: "other class", color: "var(--series-4)" },
                          { label: "incident link, tentative", color: "var(--tentative)", dashed: true }]} />
          <SiteMap data={map.data} />
          <p className="source">{map.data.source}, stored tracks and incidents of this run</p>
        </div>
        <div className="card">
          <CardHead title="How a link is made" info={linkRules(c)} />
          <ol className="answer-list">
            <li><b>1. Group.</b> Tracks lost within {k.window_s} s and {k.group_m} units of each other count as one departure. Arrivals work the same way.</li>
            <li><b>2. Check the walk.</b> The distance must fit a walk at {k.speed_min_mps} to {k.speed_max_mps} units/s.</li>
            <li><b>3. One to one.</b> Each departure gets at most one arrival.</li>
          </ol>
          <p className="source">{c.source}</p>
          <div className="subhead"><Info e={EVALUATION.handoff}>Labelled hand-off</Info>, strict rule</div>
          {score.error ? <ErrorPanel error={score.error} what="the score report could not be read" /> : score.loading ? <Loading /> : <>
            <p className="mb-0">{sc?.incident_recall ? <><b>{sc.incident_recall[0]} of {sc.incident_recall[1]}</b> found</> : <NM />}</p>
            <p className="source">{sc ? <>{sc.file}, detector {sc.detector ?? "not recorded"}, stepped, {sc.condition}. </> : "No score report. "}
              <Link className="linkish" to="/scoreboard" viewTransition>See Evaluation, under Accuracy</Link></p>
          </>}
        </div>
      </div>
      <div className="split">
        <div className="card">
          <CardHead title="Which walks are plausible, and this run's links" info={ACROSS.window} />
          {c.incidents.length === 0 ? <Empty title="No links">No incident is stored for this run.</Empty> : <>
            <Legend items={[{ label: "a plausible walk", color: "var(--verified)", dashed: true }, { label: "stored link, tentative", color: "var(--tentative)" }]} />
            <TransitWindow c={c} pick={sel?.incident_id ?? null} onPick={setPick} />
          </>}
          <p className="source">Band: {c.source}. Dots: the stored rationale of each incident.</p>
        </div>
        <div className="card">
          <CardHead title="The chosen link">{sel && <Tentative />}</CardHead>
          {sel ? <>
            <div className="kv"><span>gap</span><b>{sel.gap_s === null ? <NM text="not recorded" /> : `${sel.gap_s} s`}</b></div>
            <div className="kv"><span>ground distance, calibration units</span><b>{sel.distance ?? <NM text="not recorded" />}</b></div>
            <p className="mt-3">{sel.rationale}</p>
            <Link className="btn" to={`/incidents/${sel.incident_id}`} viewTransition>Open the incident</Link>
          </> : <p className="muted">No incident is stored for this run.</p>}
        </div>
      </div>
    </div>
  );
}
