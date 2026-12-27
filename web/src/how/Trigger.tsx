// Section 4, Trigger: four rules turn tracks into event candidates, per camera. Each track's life is a bar; each
// candidate the Trigger emitted sits on its track's bar at the time its rule fired. The rule settings are read
// from config/triggers.yaml; the zone and the inside/outside test are the Trigger's own.
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useApi, type EventRow, type HowTrigger } from "../lib/api";
import { DESIGN, lanes, RULE_INFO } from "../lib/explain/design-events";
import { cam, sentence, typeName } from "../lib/format";
import { useRun } from "../lib/run";
import { Legend, useWidth } from "../charts/charts";
import { Info } from "../components/Info";
import { CardHead, ErrorPanel, Loading } from "../components/ui";
import { FrameBoxes } from "./FrameBoxes";

const RULES: { key: string; type: string[]; what: string; color: string; shape: string }[] = [
  { key: "appearance", type: ["object_appearance"], what: "a new object has been in view for a few frames, and was not there at the start", color: "var(--verified)", shape: "M0,-8 L8,7 L-8,7 Z" },
  { key: "disappearance", type: ["object_disappearance"], what: "a tracked object has been out of view long enough to be gone, not just hidden for a moment", color: "var(--alert)", shape: "M0,8 L8,-7 L-8,-7 Z" },
  { key: "zone", type: ["zone_entry", "zone_exit"], what: "an object crosses into or out of a marked zone and stays across for a few frames", color: "var(--series-1)", shape: "M-7,-7 H7 V7 H-7 Z" },
  { key: "stationary", type: ["stationary_object"], what: "an object stays close to one spot for long enough", color: "var(--tentative)", shape: "M0,-8 L8,0 L0,8 L-8,0 Z" },
];
/** Plain names for the settings; one without a name shows its key. */
const SETTING: Record<string, string> = {
  priority: "priority (lower is more urgent)", class_filter: "object classes", min_frames: "frames it must be seen in",
  gone_after_frames: "frames unseen before it is gone", confirm_frames: "frames in a row on the new side",
  dwell_s: "seconds it must stay still", eps_frac: "movement allowed (share of its box height)",
};
const ruleOf = (t: string) => RULES.find((r) => r.type.includes(t));

function settings(cfg: Record<string, unknown>, key: string): [string, unknown][] {
  const v = cfg[key];
  return v && typeof v === "object" ? Object.entries(v as Record<string, unknown>).filter(([k]) => k !== "enabled") : [];
}

function Lanes({ tracks, events, span }: { tracks: HowTrigger["tracks"]; events: EventRow[]; span: number }) {
  const [box, W] = useWidth();
  const row = 24, m = { l: 130, r: 16, t: 26, b: 30 };
  const H = m.t + m.b + row * tracks.length;
  const x = (t: number) => m.l + (t / span) * (W - m.l - m.r);
  const idx = new Map(tracks.map((t, i) => [t.track_id, i]));
  const ticks = Array.from({ length: Math.floor(span / 10) + 1 }, (_, i) => i * 10);
  return (
    <div ref={box}><svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Track lives and the candidates fired on them">
      <g className="grid">{ticks.map((t) => <line key={t} x1={x(t)} x2={x(t)} y1={m.t - 6} y2={H - m.b} />)}</g>
      {ticks.map((t) => <text key={t} x={x(t)} y={H - 10} textAnchor="middle">{t}</text>)}
      <text className="title" x={W - m.r} y={H - 10} textAnchor="end">scene s</text>
      {tracks.map((t, i) => (
        <g key={t.track_id}>
          <text x={m.l - 10} y={m.t + i * row + 16} textAnchor="end" style={{ fill: "var(--text)" }}>
            #{t.track_id.split(":")[1]} {t.label}</text>
          <rect x={x(t.t_first)} y={m.t + i * row + 6} width={Math.max(3, x(t.t_last) - x(t.t_first))} height={row - 12} fill="var(--surface-3)" />
        </g>
      ))}
      {events.map((e) => {
        const r = ruleOf(e.type);
        const i = e.tracks.map((t) => idx.get(t)).find((v) => v !== undefined);
        if (!r || i === undefined) return null;
        return (
          <Link key={e.event_id} to={`/events/${e.event_id}`} viewTransition aria-label={`${typeName(e.type)} at ${e.detected.toFixed(1)} s`}>
            <path d={r.shape} transform={`translate(${x(e.detected)},${m.t + i * row + row / 2})`} fill={r.color} stroke="var(--surface)" strokeWidth={1.5}>
              <title>{`${sentence(typeName(e.type))}, fired at ${e.detected.toFixed(1)} s, spans ${e.t_start.toFixed(1)} to ${e.t_end.toFixed(1)} s`}</title>
            </path>
          </Link>);
      })}
    </svg></div>
  );
}

export default function Trigger() {
  const { api, run } = useRun();
  const t = useApi<HowTrigger>(api("/how/trigger"));
  const events = useApi<EventRow[]>(api("/events"));
  const [camera, setCamera] = useState<string | null>(null);
  const cams = run?.cameras ?? [];
  const c = camera ?? cams[cams.length - 1] ?? "";
  const tracks = useMemo(() => (t.data?.tracks ?? []).filter((x) => x.camera === c), [t.data, c]);
  const evs = useMemo(() => (events.data ?? []).filter((e) => e.camera === c), [events.data, c]);
  if (!run) return null;
  if (t.error || events.error) return <ErrorPanel error={(t.error ?? events.error)!} />;
  if (!t.data || !events.data) return <Loading />;
  const d = t.data;
  const span = Math.max(1, ...d.tracks.map((x) => x.t_last), ...events.data.map((e) => e.t_end));
  const zones = d.zones[c] ?? [];
  const zoneEvent = evs.find((e) => e.type === "zone_entry" && d.zone_paths[e.tracks[0]]);
  const path = zoneEvent ? d.zone_paths[zoneEvent.tracks[0]] : undefined;
  const zoneFrame = zoneEvent ? Math.round(zoneEvent.t_start * run.fps) : 0;
  const counts = RULES.map((r) => evs.filter((e) => r.type.includes(e.type)).length);

  return (
    <div className="grid">
      <div>
        <div className="grid g2">
          {RULES.map((r, i) => (
            <div key={r.key} className="card">
              <div className="headline">
                <h3 className="titled"><svg width="20" height="20" viewBox="-10 -10 20 20" aria-hidden="true"><path d={r.shape} fill={r.color} /></svg>
                  {RULE_INFO[r.key].title}<Info e={RULE_INFO[r.key]} /></h3>
                <span>{counts[i]} on {cam(c)}</span>
              </div>
              <p>Fires when {r.what}.</p>
              {settings(d.config, r.key).map(([k, v]) => (
                <div className="kv" key={k}><span>{SETTING[k] ?? k.replace(/_/g, " ")}</span>
                  <b>{Array.isArray(v) ? (v.length ? v.join(", ") : "any") : String(v)}</b></div>))}
            </div>))}
        </div>
        <p className="source">Settings from {d.source}</p>
      </div>

      <div className="card">
        <CardHead title={`Every track on ${cam(c)}, and what fired on it`} info={lanes(d.config.event_window_s)}>
          <div className="viewtoggle" role="group" aria-label="Camera">
            {cams.map((x) => <button key={x} aria-pressed={x === c} onClick={() => setCamera(x)}>{sentence(cam(x))}</button>)}
          </div>
        </CardHead>
        {tracks.length ? <Lanes tracks={tracks} events={evs} span={span} /> : <p className="muted">No track is stored for this camera.</p>}
        <p className="source">tracks and events of this run; click a mark to open its event</p>
      </div>

      {zones.length > 0 && <div className="split">
        <div className="card">
          <CardHead title={`The zone on ${cam(c)}`} info={DESIGN.coordinates} />
          <Legend items={[{ label: "inside the zone", color: "var(--video-person)" }, { label: "outside", color: "var(--video-other)" }]} />
          <FrameBoxes camera={c} frame={zoneFrame} have={run.frames[c]} size={run.src_size}
                      tag={zoneEvent ? `${zoneEvent.t_start.toFixed(1)} s, track ${zoneEvent.tracks[0]}` : sentence(cam(c))}>
            {zones.map((z) => <polygon key={z.zone_id} points={z.polygon.map((p) => p.join(",")).join(" ")} fill="var(--video-person)" fillOpacity={0.14}
                                       stroke="var(--video-person)" strokeWidth={4} strokeDasharray="14 8" />)}
            {path?.points.map(([ts, px, py, inside], i) => (
              <circle key={i} cx={px} cy={py} r={ts <= (zoneEvent?.t_end ?? 0) ? 12 : 7} fill={inside ? "var(--video-person)" : "var(--video-other)"} stroke="var(--frame-bg)" strokeWidth={2}
                      opacity={ts <= (zoneEvent?.t_end ?? 0) ? 0.95 : 0.35} />))}
          </FrameBoxes>
          <p className="source">Zone from the clip set, path from track_observations of this run</p>
        </div>
        <div className="card">
          <h2>One crossing</h2>
          {zones.map((z) => <div className="kv" key={z.zone_id}><span>zone</span><b>{z.zone_id}{z.name ? `, ${z.name}` : ""}</b></div>)}
          {path && zoneEvent ? <>
            <div className="kv"><span>track</span><b>{zoneEvent.tracks[0]}</b></div>
            <div className="kv"><span>frames outside</span><b>{path.points.filter((p) => !p[3]).length}</b></div>
            <div className="kv"><span>frames inside</span><b>{path.points.filter((p) => p[3]).length}</b></div>
            <div className="kv"><span>event</span><b><Link className="linkish" to={`/events/${zoneEvent.event_id}`} viewTransition>{sentence(typeName(zoneEvent.type))} at {zoneEvent.t_start.toFixed(1)} s</Link></b></div>
            <p className="mt-3 mb-0">{sentence(zoneEvent.reason)}</p>
          </> : <p className="muted mt-3">No zone entry was fired on this camera.</p>}
        </div>
      </div>}
    </div>
  );
}
