// EVALUATION: what the measurements showed. Every figure is read from a report file on this machine; a figure a
// report does not hold reads "not measured". Counts, never percentages. Windows figures are not typed in (D-044).
import { useState, type ReactNode } from "react";
import { useApi, type BenchRow, type LiveRow, type PerceptionRow, type Score, type TriageRun } from "../lib/api";
import { DEVICE_COLOR, stamp, typeName } from "../lib/format";
import { detectorAlone, EVALUATION } from "../lib/explain/evaluation";
import { UI } from "../lib/explain/ui";
import { Bars, BoxPlot, Legend } from "../charts/charts";
import { Icon } from "../components/Icon";
import { Info, type Explain } from "../components/Info";
import { CardHead, Chip, Empty, ErrorPanel, Hero, Loading, NM, Source, Tabs, Val } from "../components/ui";

type Tab = "findings" | "speed" | "accuracy";
const NO_DEVICE = "var(--line-strong)";
export const cfgLabel = (r: LiveRow) => (r.slow_loop === "stub" ? "stub (no model)" : `VLM ${r.local_model ?? "model not recorded"}`);
const devLabel = (d: string | null) => `detector on ${d ?? "device not recorded"}`;
export const WINDOWS = "Windows 11 (Ryzen 7735U): reports not on this machine, see DECISIONS D-044";

export default function Scoreboard() {
  const [tab, setTab] = useState<Tab>("findings");
  const perc = useApi<PerceptionRow[]>("/api/reports/perception");
  const live = useApi<LiveRow[]>("/api/reports/live");
  const bench = useApi<BenchRow[]>("/api/reports/bench");
  const triage = useApi<TriageRun[]>("/api/reports/triage");
  const score = useApi<Score | null>("/api/reports/score");
  const err = perc.error ?? live.error ?? bench.error ?? triage.error ?? score.error;
  const ready = perc.data && live.data && bench.data && triage.data && score.data !== undefined;
  const conds = [...new Set([...(perc.data ?? []), ...(live.data ?? []), ...(bench.data ?? [])].map((r) => r.condition))].sort();
  const machines = [...new Set([...(perc.data ?? []), ...(live.data ?? []), ...(bench.data ?? [])].map((r) => r.machine).filter(Boolean))] as string[];

  return (
    <>
      <Hero title="Evaluation" info={EVALUATION.page}>What was measured, what it showed, and what was not measured.</Hero>
      <div className="cluster mb-5">
        <span className="chips"><span className="muted">Measured on</span>{machines.join(", ") || <NM text="machine not recorded" />}</span>
        <span className="chips">{conds.map((c) => <Chip key={c} kind={c.startsWith("controlled") ? "ok" : "warn"}>{c}</Chip>)}<Info e={UI.condition} /></span>
        <NM text={WINDOWS} />
      </div>
      <Tabs label="Evaluation" value={tab} onChange={setTab}
            tabs={[{ id: "findings", label: "Findings" }, { id: "speed", label: "Speed" }, { id: "accuracy", label: "Accuracy" }]} />
      <div data-tour="evaluation">{err ? <ErrorPanel error={err} what="the reports could not be read" /> : !ready ? <Loading what="Reading reports" />
        : tab === "findings" ? <Findings live={live.data!} triage={triage.data!} score={score.data!} />
        : tab === "speed" ? <Speed perc={perc.data!} live={live.data!} bench={bench.data!} />
        : <Accuracy score={score.data!} />}</div>
    </>
  );
}

function Finding({ n, title, info, ids, children }: { n: number; title: string; info: Explain; ids: string; children: ReactNode }) {
  return (
    <div className="card">
      <CardHead title={`${n}. ${title}`} info={info} />
      {children}
      <Source summary="Design decisions">
        <p className="mono">{ids}</p>
        <p>Recorded in docs/DECISIONS.md, with the measurements behind each one.</p>
      </Source>
    </div>
  );
}

export function latestPerConfig(rows: LiveRow[]) {
  const m = new Map<string, LiveRow>(); // files sort by timestamp: keep the newest per configuration
  for (const r of rows) m.set(`${r.slow_loop}|${r.local_model}|${r.device}`, r);
  return [...m.values()];
}

export function DroppedBars({ rows }: { rows: LiveRow[] }) {
  const cats = [...new Set(rows.map(cfgLabel))].sort((a, b) => Number(!a.startsWith("stub")) - Number(!b.startsWith("stub")) || a.localeCompare(b));
  const devs = [...new Set(rows.map((r) => r.device))];
  // The label comes from the reports: the cameras they list and the frames they decoded (a drop is a decoded frame
  // the detector had no time for). If the reports disagree, no single denominator is shown.
  const cams = new Set(rows.flatMap((r) => Object.keys(r.dropped_per_camera ?? {})));
  const decoded = [...new Set(rows.map((r) => r.decoded_total))];
  const yLabel = decoded.length === 1 && decoded[0] != null && cams.size
    ? `frames dropped (${cams.size} cameras, of ${decoded[0].toLocaleString("en-US")} decoded)`
    : "frames dropped (of each report's decoded frames)";
  return <>
    <Legend items={devs.map((d) => ({ label: devLabel(d), color: d ? DEVICE_COLOR[d] ?? NO_DEVICE : NO_DEVICE }))} />
    <Bars yLabel={yLabel} categories={cats} series={devs.map((d) => ({
      name: devLabel(d), color: d ? DEVICE_COLOR[d] ?? NO_DEVICE : NO_DEVICE,
      values: cats.map((c) => rows.filter((r) => r.device === d && cfgLabel(r) === c).at(-1)?.dropped_total ?? null),
    }))} />
  </>;
}

function Findings({ live, triage, score }: { live: LiveRow[]; triage: TriageRun[]; score: Score | null }) {
  const rows = latestPerConfig(live.filter((r) => r.device));
  return (
    <div className="grid g2">
      <Finding n={1} info={EVALUATION.compete} title="The detector and the AI model slow each other down; which device is better is not settled" ids="D-044, D-056, D-057">
        {rows.length ? <DroppedBars rows={rows} /> : <NM text="no live report with a recorded device" />}
        <Source summary={<>{rows.length} report(s), {[...new Set(rows.map((r) => r.condition))].join("; ")}</>}>
          <ul className="mono">{rows.map((r) => <li key={r.file}>{r.file}</li>)}</ul>
          <p>{WINDOWS}.</p>
        </Source>
      </Finding>

      <Finding n={2} info={EVALUATION.triage} title="Urgent events get the model's time first" ids="D-040, D-042, D-047">
        {triage.length === 0 ? <NM text="no run with a routing log" /> : triage.map((t) => (
          <div key={t.file}>
            <Legend items={[{ label: "sent", color: "var(--line-strong)" }, { label: "answered", color: "var(--verified)" }]} />
            <Bars height={240} yLabel="events" categories={t.table.map((x) => `P${x.priority}`)}
                  series={[{ name: "sent", color: "var(--line-strong)", values: t.table.map((x) => x.sent) },
                           { name: "answered", color: "var(--verified)", values: t.table.map((x) => x.answered) }]} />
            <p className="source">{t.file}, {t.mode ?? "mode not recorded"}, {t.condition}</p>
          </div>
        ))}
      </Finding>

      <Finding n={3} info={EVALUATION.key} title="Checked against a hand-made answer key, in counts only" ids="D-015, D-028, D-036, D-050">
        {!score ? <NM text="no score report" /> : <>
          <Legend items={[{ label: "labelled", color: "var(--line-strong)" }, { label: "found", color: "var(--series-1)" }]} />
          <Bars height={260} yLabel="labelled observations" categories={score.per_type.map((t) => typeName(t.type))}
                series={[{ name: "labelled", color: "var(--line-strong)", values: score.per_type.map((t) => t.observations_labelled) },
                         { name: "found", color: "var(--series-1)", values: score.per_type.map((t) => t.observations_matched) }]} />
          <p className="mt-3 mb-0">Cross-camera hand-off, strict rule: {score.incident_recall ? <b>{score.incident_recall[0]} of {score.incident_recall[1]}</b> : <NM />}</p>
          <p className="source">{score.file}, detector {score.detector ?? "not recorded"}, stepped, {score.condition}</p>
        </>}
      </Finding>

      <Finding n={4} info={EVALUATION.defects} title="Measuring found defects the tests had missed; each now has its own test" ids="D-035, D-053, D-055, D-057">
        <div className="table-wrap"><table className="t"><thead><tr><th>found by</th><th>defect</th><th>decision</th></tr></thead><tbody>
          {BUGS.map((b) => <tr key={b.test}><td>{b.by}</td><td>{b.bug}<div className="faint mono fs-xs">{b.test}</div></td><td className="mono">{b.d}</td></tr>)}
        </tbody></table></div>
      </Finding>
    </div>
  );
}

const BUGS = [
  { by: "track churn on the recorded run", bug: "a box of another class revived a person track", test: "test_detector_tracker.py::test_class_aware_keeps_classes_in_separate_tracks", d: "D-035" },
  { by: "qwen2.5vl benchmark", bug: "inferences written as bare strings dropped the whole answer", test: "test_reasoner.py::test_parse_answer_accepts_bare_strings_for_inferences_and_observations", d: "D-053" },
  { by: "qwen2.5vl pipeline run", bug: "the label \"null\" was taken as an object called null", test: "test_reasoner.py::test_parse_answer_reads_a_null_string_label_as_no_label", d: "D-053" },
  { by: "gemma3 benchmark", bug: "a count of \"multiple\" dropped the whole answer", test: "test_reasoner.py::test_parse_answer_keeps_an_observation_whose_count_is_not_a_number", d: "D-055" },
  { by: "gemma3 pipeline run", bug: "an aborted prediction marked Ollama as down, so the next event was skipped", test: "test_vlm_service.py::test_ollama_aborted_prediction_is_a_bad_answer_not_a_down_backend", d: "D-055" },
  { by: "building the dashboard", bug: "live reports did not record the detector device (--device mps was stored as the config default, cpu)", test: "test_live_run.py::test_detector_profile_records_the_device_actually_used", d: "D-057" },
];

function Speed({ perc, live, bench }: { perc: PerceptionRow[]; live: LiveRow[]; bench: BenchRow[] }) {
  const withDev = live.filter((r) => r.device);
  const [old, setOld] = useState(false);
  const rows = old ? live : withDev;
  const cats = [...new Set(rows.map(cfgLabel))].sort((a, b) => Number(!a.startsWith("stub")) - Number(!b.startsWith("stub")) || a.localeCompare(b));
  const devs = [...new Set(rows.map((r) => r.device))];
  const vl = rows.filter((r) => r.local_latencies_ms.length);
  const s = (v: number | null) => (v === null ? null : v / 1000);
  return (
    <div className="grid">
      <div className="card">
        <CardHead title="The detector on its own" info={detectorAlone(Object.keys(perc.at(-1)?.per_camera_fps ?? {}).length, perc.at(-1)?.working_fps ?? null, perc.at(-1)?.batches ?? null)}><Chip kind="warn">stepped</Chip></CardHead>
        {perc.length === 0 ? <NM text="no perception report (main.py perceive)" /> : <div className="grid g2">
          <Bars yLabel="ms per batch, one image from each camera (p50, whisker to p99)" unit=" ms"
                categories={perc.map((r, i) => `${i + 1}. ${r.device ?? "?"}`)}
                series={[{ name: "p50", color: "var(--series-1)", values: perc.map((r) => r.detect_p50_ms) }]}
                whiskers={[perc.map((r) => r.detect_p99_ms)]} />
          <div className="table-wrap"><table className="t"><thead><tr><th className="num">bar</th><th>file</th><th>detector</th><th>device</th><th className="num"><Info e={UI.percentiles}>p50</Info> ms</th><th className="num">p99 ms</th><th className="num">images/s</th></tr></thead>
            <tbody>{perc.map((r, i) => <tr key={r.file}><td className="num">{i + 1}</td><td className="mono fs-xs">{r.file}</td><td>{r.weights ?? <NM text="not recorded" />}{r.imgsz ? ` at ${r.imgsz} px` : ""}</td><td>{r.device ?? <NM text="not recorded" />}</td>
              <td className="num"><Val v={r.detect_p50_ms} digits={1} /></td><td className="num"><Val v={r.detect_p99_ms} digits={1} /></td>
              <td className="num"><Val v={r.images_per_s} digits={1} /></td></tr>)}</tbody></table></div>
        </div>}
      </div>

      <div className="card">
        <CardHead title="Everything running together, at normal speed" info={EVALUATION.live}>
          <label className="toggle"><input type="checkbox" checked={old} disabled={live.length === withDev.length} onChange={(e) => setOld(e.target.checked)} />
            Include {live.length - withDev.length} older report(s) without a recorded device</label></CardHead>
        {rows.length === 0 ? <NM text="no live report with a recorded device" /> : <>
          <div className="grid g2">
            <div><DroppedBars rows={rows} /></div>
            <div>
              <Legend items={devs.map((d) => ({ label: devLabel(d), color: d ? DEVICE_COLOR[d] ?? NO_DEVICE : NO_DEVICE }))} />
              <Bars yLabel="detector ms per batch (p50, whisker p99)" categories={cats}
                    series={devs.map((d) => ({ name: devLabel(d), color: d ? DEVICE_COLOR[d] ?? NO_DEVICE : NO_DEVICE,
                      values: cats.map((c) => rows.filter((r) => r.device === d && cfgLabel(r) === c).at(-1)?.detect_p50_ms ?? null) }))}
                    whiskers={devs.map((d) => cats.map((c) => rows.filter((r) => r.device === d && cfgLabel(r) === c).at(-1)?.detect_p99_ms ?? null))} />
            </div>
          </div>
          <Source summary={<>{rows.length} report(s), newest per configuration in the charts</>}>
            <div className="table-wrap"><table className="t"><thead><tr><th>file</th><th>detector</th><th>slow loop</th><th>dropped</th><th>VLM calls</th><th>VLM p50 s</th><th>VLM p99 s</th><th>condition</th></tr></thead>
              <tbody>{rows.map((r) => <tr key={r.file}><td className="mono fs-xs">{r.file}</td><td>{r.device ?? <NM text="not recorded" />}</td>
                <td>{cfgLabel(r)}</td><td className="num"><Val v={r.dropped_total} /></td><td className="num"><Val v={r.vlm_n} /></td>
                <td className="num"><Val v={s(r.vlm_p50_ms)} digits={1} /></td><td className="num"><Val v={s(r.vlm_p99_ms)} digits={1} /></td><td>{r.condition}</td></tr>)}</tbody></table></div>
          </Source>
        </>}
      </div>

      <div className="grid g2">
        <div className="card">
          <CardHead title="How long the model takes to answer" info={EVALUATION.latency} />
          {vl.length === 0 ? <NM text="no answered local model call in a live report" /> : <>
            <BoxPlot unit=" s" yLabel="seconds per answered call" groups={vl.map((r) => ({
              label: `${r.local_model}, ${r.device ?? "?"}, ${stamp(r.file)}`, color: r.device ? DEVICE_COLOR[r.device] ?? NO_DEVICE : NO_DEVICE,
              values: r.local_latencies_ms.map((x) => x / 1000) }))} />
            <p className="source">routing_log of {vl.length} live report(s)</p>
          </>}
        </div>
        <div className="card">
          <CardHead title="The model on its own" info={EVALUATION.bench} />
          {bench.length === 0 ? <NM text="no vlm-bench report" /> : <div className="table-wrap"><table className="t">
            <thead><tr><th>model</th><th>calls</th><th>answered</th><th>structured</th><th>cold s</th><th>warm p50 s</th><th>RSS MB</th></tr></thead>
            <tbody>{bench.map((r) => <tr key={r.file}><td>{r.model ?? <NM text="not recorded" />}<div className="faint fs-xs">{r.file}, {r.condition}</div></td>
              <td className="num"><Val v={r.n_calls} /></td><td className="num"><Val v={r.n_ok} /></td><td className="num"><Val v={r.n_structured} /></td>
              <td className="num"><Val v={s(r.cold_ms)} digits={1} /></td><td className="num"><Val v={s(r.warm_p50_ms)} digits={2} /></td>
              <td className="num"><Val v={r.ollama_rss_mb_peak} /></td></tr>)}</tbody></table>
            <p className="source">Repeated runs of one model differ and the cause is not measured, so no speed ranking is claimed (D-055).</p></div>}
        </div>
      </div>
    </div>
  );
}

function Accuracy({ score }: { score: Score | null }) {
  if (!score) return <Empty title="No score report">Run <span className="mono">main.py score</span> on a stepped run.</Empty>;
  return (
    <div className="grid">
      <div className="card">
        <CardHead title="Events found, by type" info={EVALUATION.perType}><Chip kind="warn">stepped</Chip></CardHead>
        <div className="table-wrap"><table className="t"><thead><tr><th>type</th><th>answer key</th><th className="num">found of labelled</th><th className="num">precision</th><th className="num">predictions</th><th className="num">not in the answer key</th></tr></thead>
          <tbody>{score.per_type.map((t) => <tr key={t.type}><td>{typeName(t.type)}</td>
            <td>{t.exhaustive ? "exhaustive" : "partial"}</td>
            <td className="num"><b>{t.observations_matched} of {t.observations_labelled}</b></td>
            <td className="num">{t.exhaustive && t.precision ? `${t.precision[0]} of ${t.precision[1]}` : <NM text="not stated (partial key)" />}</td>
            <td className="num">{t.predictions}</td><td className="num">{t.unmatched_predictions}</td></tr>)}</tbody></table></div>
        <p className="source">{score.file}, detector {score.detector ?? "not recorded"}, {score.condition}</p>
      </div>

      <div className="card">
        <CardHead title="Cross-camera hand-off" info={EVALUATION.handoff}>
          <Chip kind={score.incident_recall && score.incident_recall[0] === score.incident_recall[1] ? "ok" : "bad"}>
            {score.incident_recall ? `${score.incident_recall[0]} of ${score.incident_recall[1]} incidents, strict rule` : "not measured"}</Chip></CardHead>
        {score.incidents.map((inc) => (
          <div className="mb-4" key={inc.label_incident_id}>
            <p><b>{inc.label_incident_id}</b>, {inc.shared_cameras} cameras</p>
            <div className="table-wrap"><table className="t"><thead><tr><th>camera</th><th>labelled event</th><th>predicted event</th><th className="num"><Info e={UI.tiou}>tIoU</Info></th><th>result</th></tr></thead>
              <tbody>{inc.breakdown.map((b) => <tr key={b.camera_id}><td className="mono">{b.camera_id}</td><td className="mono">{b.label_event_id}</td>
                <td className="mono">{b.pred_event_id ? b.pred_event_id.slice(0, 8) : <NM text="no prediction" />}</td>
                <td className="num"><Val v={b.tiou} digits={3} /></td>
                <td><Chip kind={b.passed ? "ok" : "bad"}><Icon name={b.passed ? "check" : "cross"} />{b.passed ? "pass" : "fail"}</Chip></td></tr>)}</tbody></table></div>
          </div>
        ))}
      </div>

      <div className="card">
        <CardHead title={`The answer key: ${score.answer_key.events.length} labelled events`} info={EVALUATION.key} />
        <div className="table-wrap" style={{ maxHeight: 520, overflowY: "auto" }}><table className="t"><thead><tr><th>event</th><th>type</th><th>cameras</th><th>scene s</th><th>notes</th></tr></thead>
          <tbody>{score.answer_key.events.map((e) => <tr key={e.event_id}><td className="mono fs-sm">{e.event_id}</td><td>{typeName(e.type)}</td>
            <td className="mono">{e.camera_ids.join(", ")}</td><td className="num">{e.t_start.toFixed(1)}–{e.t_end.toFixed(1)}</td>
            <td className="muted fs-md">{e.notes ?? ""}</td></tr>)}</tbody></table></div>
        <Source summary={<>{score.answer_key.file}</>}>
          <p>Answer key: <span className="mono">{score.answer_key.file}</span>. Scored predictions and settings:</p>
          <pre className="code">{JSON.stringify(score.provenance, null, 2)}</pre>
        </Source>
      </div>
    </div>
  );
}
