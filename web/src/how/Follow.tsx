// Section 10, Follow one event: a guided tour of one stored trace. Each step highlights its agent and the channel the
// message arrived on, shows the time since the previous hop (perf_counter, trace_hops) and the stored message behind
// it. The default event is the earliest zone entry among the longest traces; any traced event can be picked.
import { useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import gsap from "gsap";
import { useApi, type EventDetail, type How, type TourHop } from "../lib/api";
import { FOLLOW, hopSource, keyOverlap, notInKey } from "../lib/explain/design-answers";
import { cam, sentence, typeName } from "../lib/format";
import { reducedMotion } from "../lib/motion";
import { useRun } from "../lib/run";
import { Icon } from "../components/Icon";
import { Info } from "../components/Info";
import { CardHead, Chip, Empty, ErrorPanel, Loading, NM, Thumb, Val, Verdict } from "../components/ui";
import { Diagram, edgeKey, edgeLine, POS } from "./Diagram";
import { agentJob, agentLabel } from "../lib/agents";

export default function Follow({ how }: { how: How }) {
  const { api, run } = useRun();
  const nav = useNavigate();
  const [pick, setPick] = useState<string | null>(null);
  const id = pick ?? how.tour.default;
  const hops = useApi<TourHop[]>(id ? api(`/how/tour/${id}`) : null);
  const detail = useApi<EventDetail>(id ? api(`/events/${id}`) : null);
  const [step, setStep] = useState(0);
  const pulse = useRef<SVGCircleElement>(null);
  const chans = how.topology.channels;

  const list = hops.data ?? [];
  const h = list[Math.min(step, Math.max(0, list.length - 1))];
  // How the event reached this hop's agent. If a channel carries the hop's message type into the agent, the agent
  // received that message (Memory recording a candidate). Otherwise the agent produced it (the Reasoner's result), and
  // the event arrived on a channel from the most recent earlier hop's agent (the Router's request).
  const received = h ? chans.find((c) => c.message_type === h.message_type && c.to.includes(h.agent)) : undefined;
  const earlier = h ? list.slice(0, list.indexOf(h)).map((x) => x.agent).reverse() : [];
  const inbound = received ?? (h ? earlier.map((a) => chans.find((c) => c.from === a && c.to.includes(h.agent))).find(Boolean) : undefined);
  const focus = inbound && h ? edgeKey(inbound.name, h.agent) : null;

  useLayoutEffect(() => {
    const el = pulse.current;
    if (!el || !inbound || !h || reducedMotion()) return;
    const [x1, y1, x2, y2] = edgeLine(inbound, h.agent);
    const tw = gsap.fromTo(el, { attr: { cx: x1, cy: y1 }, autoAlpha: 1 }, { attr: { cx: x2, cy: y2 }, duration: 0.6, ease: "power2.inOut" });
    return () => { tw.kill(); };
  }, [step, id, inbound, h]);

  if (!how.tour.events.length) return <Empty title="No trace">This run stored no event trace to follow.</Empty>;
  const choice = how.tour.events.find((e) => e.event_id === id);
  const total = list.reduce((s, x) => s + (x.ms_since_prev ?? 0), 0);
  const ev = detail.data;
  const frame = ev?.evidence.find((e) => e.frame_index !== null);
  const endXY = inbound && h ? edgeLine(inbound, h.agent).slice(2) : h ? (POS[h.agent] ?? [0, 0]) : [0, 0];

  return (
    <div className="grid">
      <div className="card" data-tour="follow">
        <CardHead title={choice ? `${sentence(typeName(choice.type))}, ${cam(choice.camera)}, ${choice.t_start.toFixed(1)} s` : "Traced event"} info={FOLLOW.event}>
          <label><span className="sr-only">Event to follow</span>
            <select className="btn" value={id ?? ""} onChange={(e) => { setPick(e.target.value); setStep(0); }}>
              {how.tour.events.map((e) => (
                <option key={e.event_id} value={e.event_id}>{e.t_start.toFixed(1)} s, {cam(e.camera)}, {typeName(e.type)}, {e.hops} hops</option>))}
            </select></label>
        </CardHead>
        {choice && <div className="chips mb-3">
          <Verdict v={choice.verdict} />
          {choice.zone && <Chip>zone {choice.zone}</Chip>}
          {choice.tracks.length > 0 && <Chip>track {choice.tracks.join(", ")}</Chip>}
          {choice.answer_key.length
            ? <Chip><Info e={keyOverlap(how.key_file)}>overlaps the answer key</Info> {choice.answer_key.join(", ")}</Chip>
            : <Chip><Info e={notInKey(how.key_file)}>not in the answer key</Info></Chip>}
        </div>}

        {hops.error ? <ErrorPanel error={hops.error} /> : !hops.data ? <Loading /> : <>
          <div className="steps" role="tablist" aria-label="Hops">
            {list.map((x, i) => (
              <button key={x.hop} role="tab" aria-selected={i === step} onClick={() => setStep(i)}>
                <span className="n">{x.hop}</span>{agentLabel(x.agent)}</button>))}
          </div>
          <Diagram channels={chans} highlight={h?.agent} focusEdge={focus}
                   label={h ? `Hop ${h.hop}: ${agentLabel(h.agent)}, ${h.action}` : "No hop stored"}>
            <circle ref={pulse} className="dg-pulse" r={8} cx={endXY[0]} cy={endXY[1]} style={{ visibility: inbound ? "visible" : "hidden" }} />
          </Diagram>
          <div className="headline mt-4 mb-0">
            <button className="btn" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}><Icon name="left" />Previous hop</button>
            <span className="muted">Hop {h?.hop} of {list.length - 1}, end to end <Val v={list.length > 1 ? total : null} unit="ms" digits={1} /></span>
            <button className="btn primary" onClick={() => setStep((s) => Math.min(list.length - 1, s + 1))} disabled={step >= list.length - 1}>Next hop<Icon name="right" /></button>
          </div>
        </>}
      </div>

      {h && <div className="split">
        <div className="card">
          <CardHead title={`${h.hop}. ${agentLabel(h.agent)}: ${h.action}`}
                    info={hopSource(inbound, how.topology.agents.find((a) => a.agent === h.agent)?.file)}>
            {h.ms_since_prev === null ? <span className="muted">start of the trace</span>
              : <span>+<Val v={h.ms_since_prev} unit="ms" digits={h.ms_since_prev < 10 ? 2 : 0} /></span>}
          </CardHead>
          <p>{agentJob(h.agent)}.{" "}
            {h.ms_since_prev === null ? <>The trace starts with the <b>{h.message_type}</b> it published.</>
              : received ? <>It received the <b>{h.message_type}</b> on <span className="mono">{received.name}</span>.</>
              : <>It took the event from {inbound ? <span className="mono">{inbound.name}</span> : "no drawn channel"} and produced the <b>{h.message_type}</b>.</>}</p>
          {h.agent === "reasoner" && <p>{run?.recorded_answers
            ? "This time includes the wait in the Reasoner's queue and the replayed wait. No model was called."
            : "This time includes the wait in the Reasoner's queue, not only the model call."}</p>}
          <h3 className="subhead">The stored message</h3>
          {h.message ? <pre className="code">{JSON.stringify(h.message, null, 2)}</pre> : <NM text="not stored" />}
          <p className="source">{h.table ?? "no table"}, time from trace_hops.{h.note ? ` ${h.note}` : ""}</p>
        </div>
        <div className="card">
          <CardHead title="The frame" />
          {detail.error ? <ErrorPanel error={detail.error} /> : !ev ? <Loading />
            : frame ? <Thumb camera={frame.camera_id} frame={frame.frame_index} have={run?.frames[frame.camera_id]}
                             label={`${cam(frame.camera_id)}, frame ${frame.frame_index}`} />
            : <Empty title="No keyframe">No evidence frame is stored for this event.</Empty>}
          {choice && <div className="cluster">
            <button className="btn primary" onClick={() => nav(`/?t=${choice.t_start.toFixed(1)}&follow=${choice.tracks.join(",")}`, { viewTransition: true })}>Show on Overview</button>
            <button className="btn" onClick={() => nav(`/events/${choice.event_id}`, { viewTransition: true })}>Event details</button>
          </div>}
        </div>
      </div>}
    </div>
  );
}
