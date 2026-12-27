// One event: how far it travelled, what fired it, its keyframes, the model's answer verbatim, the verifier's verdict per
// claim, and its route and trace. Nothing is summarised beyond the stored rows.
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useApi, type EventDetail as Detail } from "../lib/api";
import { agentLabel, agentLoop } from "../lib/agents";
import { EVENT } from "../lib/explain/records";
import { UI } from "../lib/explain/ui";
import { cam, reasonText, sentence, typeName } from "../lib/format";
import { useRun } from "../lib/run";
import { HBars } from "../charts/charts";
import { Info } from "../components/Info";
import LineMap from "../components/LineMap";
import { CardHead, Chip, Empty, ErrorPanel, GidChips, Hero, Loading, NM, Source, Tabs, Tentative, Thumb, Val, Verdict } from "../components/ui";

type Tab = "answer" | "verifier" | "route";

export default function EventDetail() {
  const { id } = useParams();
  const { run, api } = useRun();
  const d = useApi<Detail>(api(`/events/${id}`));
  const [tab, setTab] = useState<Tab>("answer");
  const nav = useNavigate();
  if (!run) return null;
  if (d.error) return <ErrorPanel error={d.error} what="this event could not be loaded" />;
  if (!d.data) return <Loading />;
  const { event: e, reasoning, routing, hops, evidence } = d.data;
  const sent = e.route === "local" || e.route === "cloud";

  return (
    <>
      <Hero title={`${sentence(typeName(e.type))}, ${cam(e.camera)}, ${e.t_start.toFixed(1)}–${e.t_end.toFixed(1)} s`}
            aside={sent ? <Verdict v={e.verdict} /> : <Chip>not sent to a model</Chip>}
            actions={<>
              <button className="btn primary" onClick={() => nav(`/?t=${e.t_start.toFixed(1)}&follow=${e.tracks.join(",")}`, { viewTransition: true })}>Show on Overview</button>
              {e.incident_id && <Link className="btn" to={`/incidents/${e.incident_id}`} viewTransition>Open the incident</Link>}
            </>}>
        {!sent ? `A rule noticed this. Router: ${reasonText(e.reason_code ?? "no_decision")}.`
          : e.verdict ? "A rule noticed this, and the answer about it was checked against the recorded tracks."
          : "A rule noticed this and the Router sent it on, but no verdict is stored."}
      </Hero>

      {hops.length > 0 && (
        <div className="card">
          <CardHead title="How far this event travelled" info={EVENT.travelled} />
          <LineMap label="How far this event travelled" reached={[...new Set(hops.map((h) => h.agent))]} />
          <p className="source">trace_hops, {hops.length} hops</p>
        </div>
      )}

      <div className="split section">
        <div className="card">
          <CardHead title="Keyframes" info={EVENT.frames} />
          {evidence.length === 0 ? <Empty title="No keyframe">No evidence frame is stored for this event.</Empty>
            : <div className="tiles-grid">{evidence.map((ev) => (
              <Thumb key={ev.evidence_id} camera={ev.camera_id} frame={ev.frame_index} have={run.frames[ev.camera_id]}
                     label={`${cam(ev.camera_id)}, ${ev.t_s === null ? "time not recorded" : `${ev.t_s.toFixed(1)} s`}`} />))}</div>}
        </div>
        <div className="card">
          <CardHead title="What fired it" info={EVENT.fired} />
          <p>{sentence(e.reason)}</p>
          <div className="kv"><span>Priority</span><Chip kind={`p${e.priority}` as "p1"}><Info e={UI.priority}>P{e.priority}</Info></Chip></div>
          <div className="kv"><span>Rule</span><b>{d.data.trigger_rule}</b></div>
          <div className="kv"><span>Rule's confidence</span><b><Val v={d.data.trigger_confidence} digits={2} nm="not recorded" /></b></div>
          <div className="kv"><span>Route</span><b>{e.route ?? "none"}, {reasonText(e.reason_code ?? "no_decision")}</b></div>
          <div className="kv"><span>Camera tracks</span><b>{e.tracks.length ? e.tracks.join(", ") : "none"}</b></div>
          {!!e.global_ids?.length && <div className="kv"><span>Floor path</span><div className="chips"><GidChips ids={e.global_ids} /></div></div>}
          {e.incident_id && <div className="kv"><span>Part of an incident</span><Tentative /></div>}
          <p className="source">events table</p>
        </div>
      </div>

      <div className="section">
        <Tabs label="Event detail" value={tab} onChange={setTab} tabs={[
          { id: "answer", label: "Model answer" }, { id: "verifier", label: "Verifier" }, { id: "route", label: "Route and trace" }]} />
      </div>

      {tab === "answer" && (reasoning.length === 0
        ? <Empty title="Not sent to a model">{routing.length ? routing[routing.length - 1].reason : "No routing decision is stored for this event."}</Empty>
        : <div className="grid">{reasoning.map((r, i) => (
          <div className="card" key={i}>
            <CardHead title="In the model's own words" info={EVENT.answer}>
              <div className="chips"><Chip>{r.model.startsWith("recorded:") ? "replayed wait (recorded answer, no model called)" : "latency"}</Chip>
                <Val v={r.latency_ms === null ? null : r.latency_ms / 1000} unit="s" digits={1} /></div>
            </CardHead>
            {r.error && <p><Chip kind="bad">error</Chip> <span className="mono">{r.error}</span></p>}
            {r.description && <div className="bubble"><p className="ans">{r.description}</p></div>}
            <div className="chips"><Chip kind="mono">{r.backend}: {r.model}</Chip><Chip>Model says: {r.uncertainty.replace(/_/g, " ")}</Chip></div>
            <Source summary="reasoning_results table, with the answer exactly as the model returned it.">
              <pre className="code">{r.raw_text || "(empty)"}</pre>
            </Source>
          </div>))}</div>)}

      {tab === "verifier" && (reasoning.length === 0 ? <Empty title="Nothing to verify">The event was not sent to a model, so there are no claims.</Empty>
        : <div className="grid">{reasoning.map((r, i) => (
          <div className="card" key={i}>
            <CardHead title="Each claim and its check" info={EVENT.verifier}><Verdict v={r.verdict} /></CardHead>
            {r.claims.length === 0 ? <Empty title="No claim">The answer held no claim the verifier could check.</Empty>
              : r.claims.map((c, k) => (
                <div key={k} className="claim">
                  <div className="headline mb-0"><b>{c.text}</b><Verdict v={c.verdict} /></div>
                  <div className="basis">{c.basis ?? "no basis recorded"}</div>
                  <div className="chips"><Chip>{c.kind}</Chip>
                    {c.object_label && <Chip>{c.object_label}{c.count !== null ? `, count ${c.count}` : ""}</Chip>}</div>
                </div>))}
            <p className="source">verification_results table</p>
          </div>))}</div>)}

      {tab === "route" && (
        <div className="grid g2">
          <div className="card">
            <CardHead title="Router decisions" info={EVENT.router} />
            {routing.length === 0 ? <NM text="no routing decision stored" />
              : routing.map((r, i) => (
                <div key={i} className="claim">
                  <div className="chips"><b>{r.route}</b><Chip kind="mono">{r.reason_code}</Chip>
                    {r.fallback_from && <Chip kind="warn">fallback from {r.fallback_from}</Chip>}</div>
                  <div className="basis">{r.reason}</div>
                </div>))}
            <p className="source">routing_decisions table</p>
          </div>
          <div className="card">
            <CardHead title="Time between agents" info={EVENT.hops} />
            {hops.length === 0 ? <NM text="no trace stored for this event" /> : <>
              <p>Starts at {agentLabel(hops[0].agent)} ({hops[0].action}).</p>
              <HBars log unit=" ms" items={hops.filter((h) => h.ms_since_prev !== null).map((h) => ({
                label: `${h.hop}. ${agentLabel(h.agent)}: ${h.action}`, value: h.ms_since_prev, color: `var(--${agentLoop(h.agent)})` }))} />
              <p className="source">trace_hops, ms since the previous hop, log scale; the Reasoner hop includes its queue.</p>
            </>}
          </div>
        </div>
      )}
    </>
  );
}
