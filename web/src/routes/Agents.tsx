// PIPELINE: who did what. The line map with this run's counts, one panel per agent from agent_status, work over the
// run (wall clock), the routing log and one event traced hop by hop.
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useApi, type Agents, type EventRow, type Hop, type RoutingRow, type EventDetail } from "../lib/api";
import { agentJob, agentLabel, agentLoop, AGENTS, type AgentId } from "../lib/agents";
import { PIPELINE, work } from "../lib/explain/pipeline";
import { cam, reasonText, sentence, typeName } from "../lib/format";
import { useRun } from "../lib/run";
import { HBars, StepLines } from "../charts/charts";
import { Info } from "../components/Info";
import LineMap from "../components/LineMap";
import { CardHead, Chip, Empty, ErrorPanel, Hero, Loading, LoopTag, NM, Tabs, Val } from "../components/ui";

// The counter that says how much work an agent did: the note under its station and its line in "Work over time".
// Agents of one loop share its colour, so the dash pattern tells them apart.
const WORK: Partial<Record<AgentId, { counter: string; dash?: string }>> = {
  trigger: { counter: "handled" }, router: { counter: "decisions" }, reasoner: { counter: "calls", dash: "12 5" },
  verifier: { counter: "verified", dash: "3 4" }, memory: { counter: "events", dash: "14 4 3 4" },
};

type Tab = "work" | "routing" | "trace";

export default function AgentsScreen() {
  const { run, api } = useRun();
  const agents = useApi<Agents>(api("/agents"), run && !run.finished ? 2000 : undefined);
  const [tab, setTab] = useState<Tab>("work");
  if (!run) return null;
  const stepped = run.playback_mode === "stepped";
  const status = new Map((agents.data?.status ?? []).map((a) => [a.agent, a]));
  const notes = Object.fromEntries(Object.entries(WORK).flatMap(([id, w]) => {
    const v = status.get(id)?.counters[w.counter];
    return v === undefined ? [] : [[id, `${v.toLocaleString("en-US")} ${w.counter}`]];
  }));

  return (
    <>
      <Hero title="Pipeline" info={PIPELINE.page}>Six agents, each with one job, on two lines. The slow line never holds up the fast one.</Hero>
      <LineMap label="The six agents in order, with what each did in this run" notes={notes} />

      {agents.error ? <ErrorPanel error={agents.error} /> : !agents.data ? <Loading />
        : agents.data.status.length === 0 ? <Empty title="No status">No agent status is stored for this run.</Empty>
        : <div className="roster">
          {agents.data.status.map((a) => (
            <div className={`card ${agentLoop(a.agent)}`} key={a.agent}>
              <div className="headline mb-0"><h3>{agentLabel(a.agent)}</h3><span className="chips"><LoopTag loop={agentLoop(a.agent)} /><Chip>{a.state}</Chip></span></div>
              <p className="job">{agentJob(a.agent)}{a.detail ? `. ${sentence(a.detail)}` : ""}</p>
              {Object.entries(a.counters).map(([k, v]) => (
                <div className="kv" key={k}><span>{k.replace(/_/g, " ")}</span><b>{v.toLocaleString("en-US")}</b></div>
              ))}
              {Object.entries(a.metrics).map(([k, v]) => {
                const detect = a.agent === "perception" && k === "last_detect_ms";
                return <div className="kv" key={k}><span>{detect ? "detector time" : k.replace(/_/g, " ")}</span>
                  <b>{detect && stepped ? <span className="titled"><NM text="not measured in a stepped replay" /><Info e={PIPELINE.steppedTiming} /></span> : <Val v={v} digits={2} />}</b></div>;
              })}
            </div>
          ))}
        </div>}

      <div className="section">
        <Tabs label="Agent detail" value={tab} onChange={setTab}
              tabs={[{ id: "work", label: "Work over time" }, { id: "routing", label: "Routing log" }, { id: "trace", label: "One event" }]} />
      </div>
      {tab === "work" && agents.data && <Work data={agents.data} stepped={stepped} />}
      {tab === "routing" && <Routing />}
      {tab === "trace" && <Trace />}
    </>
  );
}

function Work({ data, stepped }: { data: Agents; stepped: boolean }) {
  const series = AGENTS.flatMap(({ id, label, loop }) => {
    const w = WORK[id];
    if (!w) return [];
    const points = data.series.filter((s) => s.agent === id && s.counters[w.counter] !== undefined)
      .map((s) => [s.wall_s, s.counters[w.counter]] as [number, number]);
    return points.length ? [{ name: `${label} ${w.counter}`, color: `var(--${loop})`, dash: w.dash, points }] : [];
  });
  if (!series.length) return <Empty title="No samples">No status samples are stored for this run.</Empty>;
  return (
    <div className="card">
      <CardHead title="Work over time" info={work(data.series.length, stepped)}><span className="chips"><LoopTag loop="fast" /><LoopTag loop="slow" /></span></CardHead>
      <StepLines series={series} height={340} xLabel="wall seconds since the first sample" yLabel="cumulative count (log scale)" />
      <p className="source">agent_status_log, {data.series.length} samples</p>
    </div>
  );
}

function Routing() {
  const { api, run } = useRun();
  const rows = useApi<RoutingRow[]>(api("/routing"));
  const [route, setRoute] = useState<string | null>(null);
  const counts = useMemo(() => {
    const m = new Map<string, { n: number; send: boolean }>();
    for (const r of rows.data ?? []) {
      const k = `${r.route}: ${reasonText(r.reason_code)}`;
      m.set(k, { n: (m.get(k)?.n ?? 0) + 1, send: r.route === "local" || r.route === "cloud" });
    }
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n);
  }, [rows.data]);
  if (rows.error) return <ErrorPanel error={rows.error} />;
  if (!rows.data) return <Loading />;
  const routes = [...new Set(rows.data.map((r) => r.route))].sort();
  const shown = rows.data.filter((r) => !route || r.route === route);
  return (
    <div className="grid">
      <div className="card">
        <CardHead title={`${rows.data.length} routing decisions`} info={PIPELINE.router} />
        <HBars items={counts.map(([k, v]) => ({ label: k, value: v.n, color: v.send ? "var(--slow)" : "var(--series-4)" }))} />
        <p className="source">routing_log; plum bars were sent to a model</p>
      </div>
      <div className="card">
        <div className="headline"><h2 className="m-0">Log</h2>
          <div className="chips">{[null, ...routes].map((r) => (
            <button key={r ?? "all"} className="btn sm" aria-pressed={route === r}
                    onClick={() => setRoute(r)}>{r ?? "all"}</button>))}</div></div>
        <div className="table-wrap" style={{ maxHeight: 560, overflowY: "auto" }}>
          <table className="t"><thead><tr><th>scene s</th><th>event</th><th>route</th><th>reason</th><th>{run?.recorded_answers ? "replayed wait s" : "model s"}</th></tr></thead>
            <tbody>{shown.map((r, i) => (
              <tr key={i}><td className="num">{r.t_start.toFixed(1)}</td>
                <td><Link className="linkish" to={`/events/${r.event_id}`}>{typeName(r.type)}</Link> <span className="faint mono">{cam(r.camera)}</span></td>
                <td>{r.route}</td>
                <td><span className="mono fs-sm">{r.reason_code}</span><div className="muted fs-md">{r.reason}</div></td>
                <td className="num"><Val v={r.latency_ms === null ? null : r.latency_ms / 1000} digits={1} nm="not sent" /></td></tr>))}</tbody></table>
        </div>
      </div>
    </div>
  );
}

function Trace() {
  const { api } = useRun();
  const traced = useApi<{ event_id: string; hops: number }[]>(api("/traces"));
  const events = useApi<EventRow[]>(api("/events"));
  const [pick, setPick] = useState<string | null>(null);
  const id = pick ?? traced.data?.[0]?.event_id ?? null;
  const detail = useApi<EventDetail>(id ? api(`/events/${id}`) : null);
  if (traced.error) return <ErrorPanel error={traced.error} />;
  if (!traced.data) return <Loading />;
  if (!traced.data.length) return <Empty title="No trace">No trace is stored for this run.</Empty>;
  const ev = new Map((events.data ?? []).map((e) => [e.event_id, e]));
  const hops: Hop[] = detail.data?.hops ?? [];
  const timed = hops.filter((h) => h.ms_since_prev !== null);
  const total = timed.reduce((s, h) => s + (h.ms_since_prev ?? 0), 0);
  return (
    <div className="card">
      <CardHead title="One event, hop by hop" info={PIPELINE.hops}>
        <label><span className="sr-only">Event</span>
          <select className="btn" value={id ?? ""} onChange={(e) => setPick(e.target.value)}>
            {traced.data.map((t) => {
              const e = ev.get(t.event_id);
              return <option key={t.event_id} value={t.event_id}>{e ? `${e.t_start.toFixed(1)} s, ${cam(e.camera)}, ${typeName(e.type)}` : t.event_id.slice(0, 8)}, {t.hops} hops</option>;
            })}
          </select></label>
      </CardHead>
      {detail.error ? <ErrorPanel error={detail.error} /> : !detail.data ? <Loading /> : <>
        <p>Starts at {agentLabel(hops[0]?.agent)} ({hops[0]?.action}). End to end: <Val v={total} unit="ms" digits={1} /></p>
        <HBars log unit=" ms" items={timed.map((h) => ({ label: `${h.hop}. ${agentLabel(h.agent)}: ${h.action}`, value: h.ms_since_prev,
          color: `var(--${agentLoop(h.agent)})` }))} />
        <p className="source">trace_hops, log scale; the Reasoner hop includes its queue. <Link className="linkish" to={`/events/${id}`}>Open this event</Link></p>
      </>}
    </div>
  );
}
