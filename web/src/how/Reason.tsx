// Section 6, Reasoner and Verifier: one real event that reached the model. The frames sent, what was asked (the
// system prompt and the question for this event type, as the code has them), the reply verbatim, the claims parsed
// out of it, and the Verifier's verdict on each claim against the recorded tracks. Nothing here is rewritten.
import { useState } from "react";
import { useApi, type EventDetail, type How, type HowReasoning } from "../lib/api";
import { framesSent, REASON } from "../lib/explain/design-answers";
import { cam, sentence, typeName } from "../lib/format";
import { useRun } from "../lib/run";
import { Info } from "../components/Info";
import { CardHead, Chip, Empty, ErrorPanel, Loading, NM, Thumb, Val, Verdict } from "../components/ui";

export default function Reason({ how }: { how: How }) {
  const { api, run } = useRun();
  const setup = useApi<HowReasoning>(api("/how/reasoning"));
  const [pick, setPick] = useState<string | null>(null);
  const verified = setup.data?.verified_events ?? [];
  const id = pick ?? (how.tour.default && verified.includes(how.tour.default) ? how.tour.default : verified[0]) ?? null;
  const ev = useApi<EventDetail>(id ? api(`/events/${id}`) : null);
  const choices = how.tour.events.filter((e) => verified.includes(e.event_id));
  if (setup.error) return <ErrorPanel error={setup.error} />;
  if (!setup.data || !run) return <Loading />;
  if (!verified.length) return <Empty title="No answer">No event in this run reached a model and a Verifier.</Empty>;
  const s = setup.data, d = ev.data;
  const r = d?.reasoning.find((x) => !x.error) ?? d?.reasoning[0];
  const recorded = !!r?.model.startsWith("recorded:");

  return (
    <div className="card">
      <CardHead title={d ? `${sentence(typeName(d.event.type))}, ${cam(d.event.camera)}, ${d.event.t_start.toFixed(1)} s` : "Event"} info={REASON.event}>
        <label><span className="sr-only">Event</span>
          <select className="btn" value={id ?? ""} onChange={(e) => setPick(e.target.value)}>
            {(choices.length ? choices : verified.map((v) => ({ event_id: v, t_start: NaN, camera: "", type: v }))).map((e) => (
              <option key={e.event_id} value={e.event_id}>{Number.isNaN(e.t_start) ? e.event_id.slice(0, 8) : `${e.t_start.toFixed(1)} s, ${cam(e.camera)}, ${typeName(e.type)}`}</option>))}
          </select></label>
      </CardHead>
      {ev.error ? <ErrorPanel error={ev.error} /> : !d || !r ? <Loading /> : <>
        <div className="steps-flow">
          <div className="flow-step">
            <h3 className="step-k">1. {r.evidence.length} frame{r.evidence.length === 1 ? "" : "s"} sent <Info e={framesSent(s)} /></h3>
            <div className="thumbs">
              {r.evidence.map((e) => <Thumb key={e.evidence_id} camera={e.camera_id} frame={e.frame_index} have={run.frames[e.camera_id]}
                                            label={`${cam(e.camera_id)}, frame ${e.frame_index ?? "not recorded"}`} />)}
            </div>
          </div>
          <div className="flow-step">
            <h3 className="step-k">2. What was asked <Info e={REASON.asked} /></h3>
            <div className="subhead">Question for a {typeName(d.event.type)}</div>
            <pre className="code" style={{ maxHeight: 120 }}>{s.questions[d.event.type] ?? "Describe what happens in these frames."}</pre>
            <div className="subhead">Standing instructions ({s.json_mode ? "JSON mode" : s.json_mode === false ? "plain-text mode" : "mode not recorded"})</div>
            {s.system_prompt ? <pre className="code" style={{ maxHeight: 180 }}>{s.system_prompt}</pre> : <NM text="mode not recorded" />}
            <div className="chips mt-3">Facts known from tracking <NM text="not stored per request" /></div>
          </div>
        </div>
        <div className="steps-flow">
          <div className="flow-step">
            <h3 className="step-k">3. The reply, word for word</h3>
            <pre className="code">{r.raw_text}</pre>
            <div className="chips mt-3">
              <span>{recorded ? "Replayed wait" : "Model call"} <Val v={r.latency_ms === null ? null : r.latency_ms / 1000} unit="s" digits={1} /></span>
              {recorded && <span>no model called</span>}
              <span>the model calls itself: {r.uncertainty.replace(/_/g, " ")}</span>
              {r.error && <Chip kind="bad">{r.error}</Chip>}
            </div>
            <p className="source">reasoning_results, {r.backend}, {r.model}</p>
          </div>
          <div className="flow-step">
            <div className="headline mb-0">
              <h3 className="step-k">4. Each claim, checked <Info e={REASON.checks} /></h3>
              <span className="chips">Overall <Verdict v={r.verdict} /></span>
            </div>
            {r.claims.length === 0 ? <p className="muted">The reply had no structured claims, so there was nothing for the Verifier to check.</p>
              : r.claims.map((c, i) => (
                <div key={i} className="claim">
                  <div className="headline mb-0">
                    <span className="chips"><Chip>{sentence(c.kind)}</Chip>
                      {c.object_label && <Chip>{c.object_label}{c.count !== null ? `, count ${c.count}` : ""}</Chip>}</span>
                    <Verdict v={c.verdict} />
                  </div>
                  <p className="mb-0">{c.text}</p>
                  <div className="basis">{c.basis ?? <NM text="no basis stored" />}</div>
                </div>))}
            <p className="source">verification_results</p>
          </div>
        </div>
      </>}
    </div>
  );
}
