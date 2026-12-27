// Section 1, Why this design: what happens if every frame goes to a vision-language model. Every output is
// CALCULATED from the inputs; the defaults come from this run (cameras, fps, video length) and from measured model
// latencies (this run's routing log, or a vlm-bench report), each named. The measured column is this run's own rows.
import { useState } from "react";
import { Link } from "react-router";
import type { How } from "../lib/api";
import { DESIGN } from "../lib/explain/design-events";
import { fmt } from "../lib/format";
import { useRun } from "../lib/run";
import { HBars } from "../charts/charts";
import { Info } from "../components/Info";
import { CardHead, Chip, NM, Source, Stat } from "../components/ui";

function Field({ id, label, value, onChange, step = 1, min = 0, hint }: {
  id: string; label: string; value: number | ""; onChange: (v: number | "") => void; step?: number; min?: number; hint?: string;
}) {
  return (
    <label className="field" htmlFor={id}>
      <span>{label}</span>
      <input id={id} type="number" inputMode="decimal" min={min} step={step} value={value}
             onChange={(e) => onChange(e.target.value === "" ? "" : Math.max(min, +e.target.value))} />
      {hint && <small className="faint">{hint}</small>}
    </label>
  );
}

const dur = (s: number) => (s >= 3600 ? `${fmt(s / 3600, 1)} h` : s >= 120 ? `${fmt(s / 60, 1)} min` : `${fmt(s, 1)} s`);

export default function Why({ how }: { how: How }) {
  const { run } = useRun();
  const b = how.basis, t = how.triage;
  const [cams, setCams] = useState<number | "">(b.cameras ?? "");
  const [fps, setFps] = useState<number | "">(b.fps);
  const [secs, setSecs] = useState<number | "">(b.scene_s ?? "");
  const [opt, setOpt] = useState(0);
  const [call, setCall] = useState<number | "">(b.options[0] ? +(b.options[0].ms / 1000).toFixed(2) : "");
  const [par, setPar] = useState<number | "">(1);

  const ready = cams !== "" && fps !== "" && secs !== "" && call !== "" && par !== "" && call > 0 && par > 0;
  const arrive = ready ? cams * fps : null;               // frames per second
  const answer = ready ? par / call : null;               // frames per second
  const behind = ready ? arrive! - answer! : null;
  const frames = ready ? cams * fps * secs : null;
  const backlog = ready ? Math.max(0, behind! * secs) : null;
  const lastAnswer = ready ? (frames! * call) / par : null; // when the last frame's answer would arrive
  const measuredRate = b.scene_s ? t.candidates / b.scene_s : null;

  return (
    <div className="grid">
      <div className="split">
        <div className="card" data-tour="why">
          <CardHead title="If every frame went to the model" info={DESIGN.calculator}><Chip kind="warn">CALCULATED</Chip></CardHead>
          {!ready ? <p className="muted">Fill in every input to calculate. {b.options.length === 0 && <>No measured model latency was found for a default: <NM /></>}</p> : <>
            <HBars log unit=" /s" items={[
              { label: "frames arriving", value: arrive, color: "var(--alert)" },
              { label: "frames the model can answer", value: answer, color: "var(--series-1)" },
              { label: "event candidates in this run", value: measuredRate, color: "var(--verified)", note: "(measured)" },
            ]} />
            <div className="figures mt-4">
              <Stat k="falls behind by" v={Math.max(0, behind!)} unit="frames/s" digits={behind! > 0 ? 1 : 0} />
              <Stat k={`waiting after ${dur(secs as number)}`} v={backlog} unit="frames" />
              <div className="stat"><div className="v">{dur(lastAnswer!)}</div><div className="k">until the last frame is answered</div></div>
            </div>
            <p className="mt-4 mb-0">
              {behind! > 0
                ? <>For {dur(secs as number)} of video, the last answer would come {dur(lastAnswer!)} after the start, so nothing it said would be current.</>
                : <>With these inputs the model keeps up: it can answer frames as fast as they arrive.</>}
            </p>
          </>}
        </div>

        <div className="card">
          <h2>Try your own numbers</h2>
          <div className="fields">
            <Field id="c-cams" label="cameras" value={cams} onChange={setCams} min={1} hint={b.cameras ? `this run: ${b.cameras}` : undefined} />
            <Field id="c-fps" label="frames per second, each" value={fps} onChange={setFps} step={0.5} hint={`this run: ${b.fps}`} />
            <Field id="c-secs" label="seconds of video" value={secs} onChange={setSecs} step={10} min={1}
                   hint={b.scene_s ? `this run: ${b.scene_s}` : undefined} />
            <Field id="c-call" label="seconds per model call" value={call} onChange={setCall} step={0.1}
                   hint={b.options[opt] ? `measured: ${b.options[opt].label}` : "no measured default"} />
            <Field id="c-par" label="calls at once" value={par} onChange={setPar} min={1} hint="the Reasoner makes one call at a time" />
          </div>
          {b.options.length > 0 && <>
            <div className="subhead titled">Measured call times<Info e={DESIGN.callTimes} /></div>
            <div className="rows">
              {b.options.map((o, i) => (
                <button key={o.file + i} className="row" onClick={() => { setOpt(i); setCall(+(o.ms / 1000).toFixed(2)); }} aria-pressed={opt === i}>
                  <span className="t">{fmt(o.ms / 1000, 1)} s</span>
                  <span className="what">{o.label}<span className="source" style={{ display: "block" }}>{o.file}, {o.condition ?? "condition not recorded"}</span></span>
                </button>
              ))}
            </div>
          </>}
        </div>
      </div>

      <div className="card">
        <CardHead title="What this run did instead" info={DESIGN.instead}><Chip kind="ok">MEASURED</Chip></CardHead>
        <div className="figures">
          <Stat k="event candidates" v={t.candidates} />
          <Stat k="sent to a model" v={t.sent} />
          <Stat k="answered" v={t.after_send.answered ?? 0} />
          <Stat k="checked by the Verifier" v={t.verified} />
        </div>
        <p className="mt-4 mb-0">
          From {b.scene_s ? dur(b.scene_s) : <NM text="length not recorded" />} of video on {b.cameras ?? <NM text="cameras not recorded" />} cameras.
          {run?.recorded_answers && " No model called: the answers are replayed from a recording."}{" "}
          <Link className="linkish" to="/how/triage" viewTransition>See where the rest went</Link>
        </p>
        <Source summary="Stored rows of this run">
          <p>Tables: events, routing_decisions, reasoning_results, verification_results.</p>
          <p>Code: agents/trigger_agent.py, agents/router_agent.py.</p>
        </Source>
      </div>
    </div>
  );
}
