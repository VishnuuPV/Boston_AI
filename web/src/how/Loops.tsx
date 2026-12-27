// Section 2, The two loops: the recorded bus log replayed on the architecture diagram. Every dot is one stored
// bus_log row (one publish into one consumer's queue); a red cross is a publish the queue refused. The clock is the
// run's own perf_counter time, so a stepped replay plays at processing speed, not camera speed.
import { useEffect, useMemo, useRef, useState } from "react";
import { useApi, type BusLog, type How, type HowChannel, type TourHop } from "../lib/api";
import { reducedMotion } from "../lib/motion";
import { useRun } from "../lib/run";
import { Icon } from "../components/Icon";
import { CardHead, Empty, ErrorPanel, Loading, LoopTag, NM, Source } from "../components/ui";
import { Diagram, edgeKey, edgeLine, type EdgeState } from "./Diagram";
import { agentJob, agentLabel, agentLoop } from "../lib/agents";
import { busReplay, DESIGN } from "../lib/explain/design-events";

const SPEEDS = [0.05, 0.25, 1, 4, 16];
const TRAVEL_S = 0.45; // on-screen seconds a dot takes to cross its edge (display only, not a measurement)
const MAX_DOTS = 320;
const CROSS = "M-7,-7 L7,7 M7,-7 L-7,7";

/** Index of the first value > x in a sorted array. */
function upper(a: number[], x: number): number {
  let lo = 0, hi = a.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] <= x) lo = m + 1; else hi = m; }
  return lo;
}

export default function Loops({ how }: { how: How }) {
  const { api, run } = useRun();
  const bus = useApi<BusLog>(api("/how/bus"));
  const sample = useApi<TourHop[]>(how.tour.default ? api(`/how/tour/${how.tour.default}`) : null);
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(0.25);
  const [pick, setPick] = useState<string | null>("router");
  const last = useRef<number | null>(null);
  const chans = how.topology.channels;

  const span = bus.data?.span_s ?? 0;
  // the replay opens just before the first drawn message (the log's clock starts at the run's first publish of any topic)
  const start = bus.data?.n ? Math.max(0, bus.data.t[0] - 0.05) : 0;
  useEffect(() => { setNow(start); }, [start]);
  // Per edge: sorted publish times, delivered and refused apart, for counts "so far" by binary search.
  const perEdge = useMemo(() => {
    const out: Record<string, { ok: number[]; no: number[] }> = {};
    const b = bus.data;
    if (!b) return out;
    for (let i = 0; i < b.n; i++) {
      const k = edgeKey(b.channels[b.c[i]], b.to[i]);
      (out[k] ??= { ok: [], no: [] })[b.ok[i] ? "ok" : "no"].push(b.t[i]);
    }
    return out;
  }, [bus.data]);

  useEffect(() => {
    if (!playing) { last.current = null; return; }
    let raf = 0;
    const tick = (ts: number) => {
      const dt = last.current === null ? 0 : (ts - last.current) / 1000;
      last.current = ts;
      setNow((n) => {
        const next = n + dt * speed;
        if (next >= span) { setPlaying(false); return span; }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, span]);

  if (bus.error) return <ErrorPanel error={bus.error} />;
  if (!bus.data) return <Loading what="Loading the bus log" />;
  const b = bus.data;
  if (!b.n) return <Empty title="No bus log">This run stored no bus log, so there is nothing to replay.</Empty>;

  const travel = TRAVEL_S * speed;
  const edgeState: Record<string, EdgeState> = {};
  for (const [k, v] of Object.entries(perEdge)) edgeState[k] = { delivered: upper(v.ok, now), refused: upper(v.no, now) };
  const lo = upper(b.t, now - travel), hi = upper(b.t, now);
  const dots = [];
  const chanBy = new Map(chans.map((c) => [c.name, c]));
  for (let i = Math.max(lo, hi - MAX_DOTS); i < hi; i++) {
    const c = chanBy.get(b.channels[b.c[i]])!;
    const [x1, y1, x2, y2] = edgeLine(c, b.to[i]);
    const f = Math.min(1, (now - b.t[i]) / travel);
    if (b.ok[i]) {
      dots.push(<circle key={i} className="dg-dot" cx={x1 + (x2 - x1) * f} cy={y1 + (y2 - y1) * f} r={7} />);
    } else { // a refused publish stops at the queue's door
      const g = Math.min(f, 0.5);
      dots.push(<path key={i} className="dg-x" d={CROSS} transform={`translate(${x1 + (x2 - x1) * g},${y1 + (y2 - y1) * g})`} />);
    }
  }
  // The two loops' spans, from the rows: when the fast loop's last message went out, and when the slow loop's first
  // and last model answers came back.
  const fastIdx = new Set(["scene_states.trigger", "scene_states.memory", "candidates.router", "candidates.memory"].map((n) => b.channels.indexOf(n)));
  let fastEnd = 0, slowFirst: number | null = null, slowEnd = 0;
  const resIdx = b.channels.indexOf("reasoning_results");
  for (let i = 0; i < b.n; i++) {
    if (fastIdx.has(b.c[i])) fastEnd = Math.max(fastEnd, b.t[i]);
    if (b.c[i] === resIdx) { slowFirst = slowFirst ?? b.t[i]; slowEnd = Math.max(slowEnd, b.t[i]); }
  }
  const total = (k: string): [number, number] => perEdge[k] ? [perEdge[k].ok.length, perEdge[k].no.length] : [0, 0];
  const refusedTotal = Object.values(perEdge).reduce((s, v) => s + v.no.length, 0);
  const stepped = run?.playback_mode === "stepped";
  const answerWord = run?.recorded_answers ? "replayed answer" : "model answer";

  return (
    <div className="grid">
      <div className="card" data-tour="loops">
        <CardHead title="The recorded messages, replayed" info={busReplay(stepped)}>
          <span className="mono" aria-live="off">{now.toFixed(1)} s <span className="faint">of {span.toFixed(1)} s</span></span>
        </CardHead>
        <div className="cluster">
          <button className="btn primary" onClick={() => { if (now >= span) setNow(start); setPlaying((p) => !p); }} aria-pressed={playing}>
            <Icon name={playing ? "pause" : "play"} />{playing ? "Pause" : "Play"}</button>
          <button className="btn" onClick={() => { setPlaying(false); setNow(start); }}><Icon name="start" />Start</button>
          <div className="viewtoggle" role="group" aria-label="Replay speed">
            {SPEEDS.map((s) => <button key={s} aria-pressed={speed === s} onClick={() => setSpeed(s)}>{s}x</button>)}
          </div>
          {slowFirst !== null && <button className="btn" onClick={() => { setNow(Math.max(0, slowFirst! - 1)); setSpeed(4); setPlaying(true); }}>
            Skip to the first {answerWord}</button>}
        </div>
        <label className="sr-only" htmlFor="bus-scrub">Replay time</label>
        <input id="bus-scrub" className="scrub" type="range" min={0} max={span} step={0.05} value={now}
               onChange={(e) => { setPlaying(false); setNow(+e.target.value); }} />
        <Diagram channels={chans} highlight={pick} onPick={setPick} edgeState={edgeState}
                 label="The six agents and the bus channels between them, replaying the recorded bus log">
          {dots}
        </Diagram>
        <div className="cluster mt-3 mb-3 muted">
          <span className="titled"><svg width="20" height="20" viewBox="-10 -10 20 20" aria-hidden="true"><circle className="dg-dot" r={7} /></svg>delivered into a queue</span>
          <span className="titled"><svg width="20" height="20" viewBox="-10 -10 20 20" aria-hidden="true"><path className="dg-x" d={CROSS} /></svg>refused: the queue was full</span>
          <NM text="queue depth over time is not stored" />
        </div>
        <p>
          The fast loop's last message went out at <b>{fastEnd.toFixed(2)} s</b>.{" "}
          {slowFirst !== null
            ? <>The first {answerWord} came back at <b>{slowFirst.toFixed(1)} s</b>, the last at <b>{slowEnd.toFixed(1)} s</b>.</>
            : <>No model answer is in the bus log.</>}{" "}
          {refusedTotal ? <><b>{refusedTotal.toLocaleString("en-US")}</b> messages were refused.</> : "No message was refused."}
          {run?.recorded_answers && " No model called: the answers are replayed from a recording."}
          {run?.source_run && (stepped
            ? " Perception replays a recording here, so the fast loop runs at replay speed, not camera speed."
            : " Perception replays a recording here.")}
        </p>
        {reducedMotion() && <p className="muted">Reduced motion is on: the replay does not start by itself. Drag the slider to move through it.</p>}
        <Source summary={`bus_log, ${b.n.toLocaleString("en-US")} stored rows, replayed on the run's ${stepped ? "processing clock, not camera time" : "own clock"}`}>
          <p>Clock: {b.clock ?? "not recorded"}.</p>
          {run?.source_run && <p>Perception replays the stored SceneStates of <span className="mono">{run.source_run.split("/").pop()}</span>.</p>}
          {Object.keys(b.left_out).length > 0 && <p>Not drawn: {Object.entries(b.left_out).map(([k, v]) => `${k} (${v.toLocaleString("en-US")})`).join(", ")}.</p>}
          <p>Channels: {how.topology.source}.</p>
        </Source>
      </div>

      {pick && <AgentCard agent={pick} chans={chans} total={total} sample={sample.data} source={how.topology.source}
                          file={how.topology.agents.find((a) => a.agent === pick)?.file} />}
    </div>
  );
}

function AgentCard({ agent, chans, total, sample, file, source }: {
  agent: string; chans: HowChannel[]; total: (k: string) => [number, number]; sample: TourHop[] | undefined; file?: string; source: string;
}) {
  const ins = chans.filter((c) => c.to.includes(agent));
  const outs = chans.filter((c) => c.from === agent);
  const hop = sample?.find((h) => h.agent === agent && outs.some((c) => c.message_type === h.message_type)) ?? null;
  const row = (c: HowChannel, to: string) => {
    const [ok, no] = total(edgeKey(c.name, to));
    return (
      <div className="kv" key={c.name + to}>
        <span>{c.message_type} {to === agent ? `from ${agentLabel(c.from)}` : `to ${agentLabel(to)}`}</span>
        <b>{ok.toLocaleString("en-US")} delivered{no ? `, ${no.toLocaleString("en-US")} refused` : ""}<br />
          <span>queue of {c.capacity}, when full: {c.policy.replace(/_/g, " ")}</span></b>
      </div>
    );
  };
  return (
    <div className="grid g2">
      <div className="card">
        <CardHead title={agentLabel(agent)} info={DESIGN.queue}><LoopTag loop={agentLoop(agent)} /></CardHead>
        <p>{agentJob(agent)}.</p>
        <div className="subhead">Receives</div>
        {ins.length ? ins.map((c) => row(c, agent)) : <p className="muted">The camera frames.</p>}
        <div className="subhead">Sends</div>
        {outs.length ? outs.flatMap((c) => c.to.map((to) => row(c, to))) : <p className="muted">Nothing: it writes rows to the database.</p>}
        <Source summary={`bus_log, and the channel table in ${source}`}>
          <p>Code: <span className="mono">{file ?? "not recorded"}</span></p>
          {[...ins, ...outs].map((c) => <p key={c.name}><span className="mono">{c.name}</span> ({c.message_type}){c.note ? `: ${c.note}` : ""}</p>)}
        </Source>
      </div>
      <div className="card">
        <CardHead title="A real message it sent" info={DESIGN.message} />
        {!sample ? <Loading /> : !hop
          ? <p className="muted">{outs.length ? <NM text="no stored copy for the traced event" /> : "Memory sends no message. What it writes is every row the other pages show."}</p>
          : <>
            <pre className="code">{JSON.stringify(hop.message, null, 2)}</pre>
            {hop.note && <p className="muted mt-3 mb-0">{hop.note}</p>}
            <p className="source">{hop.message_type}, hop {hop.hop} of the traced event, {hop.table ? <>from <span className="mono">{hop.table}</span></> : "not stored"}</p>
          </>}
      </div>
    </div>
  );
}
