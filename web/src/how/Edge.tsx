// Section 9, Edge and cloud: the model runs on the same machine as the cameras' detector, or in the cloud. On one
// machine the two compete for the hardware; this section shows that contention from the live reports on this machine.
// The cloud and Windows have no reports here, and the screen says so instead of showing a number.
import { useApi, type BenchRow, type LiveRow } from "../lib/api";
import { EDGE } from "../lib/explain/design-answers";
import { UI } from "../lib/explain/ui";
import { Info } from "../components/Info";
import { CardHead, Chip, ErrorPanel, Loading, NM, Source, Val } from "../components/ui";
import { cfgLabel, DroppedBars, latestPerConfig, WINDOWS } from "../routes/Scoreboard";

export default function Edge() {
  const live = useApi<LiveRow[]>("/api/reports/live");
  const bench = useApi<BenchRow[]>("/api/reports/bench");
  if (live.error || bench.error) return <ErrorPanel error={(live.error ?? bench.error)!} />;
  if (!live.data || !bench.data) return <Loading />;
  const rows = latestPerConfig(live.data.filter((r) => r.device));
  const machines = [...new Set(rows.map((r) => r.machine ?? "machine not recorded"))];
  const conds = [...new Set(rows.map((r) => r.condition))];
  const benchLatest = Object.values(Object.fromEntries(bench.data.filter((b) => b.model).map((b) => [b.model!, b])));
  const benchConds = [...new Set(benchLatest.map((b) => b.condition))];

  return (
    <div className="grid">
      <div className="split">
        <div className="card">
          <CardHead title="Detector and model on one machine" info={EDGE.shared}>{rows.length > 0 && <Chip kind="ok">MEASURED, realtime 1x</Chip>}</CardHead>
          {rows.length ? <>
            <DroppedBars rows={rows} />
            <Source summary={<>live_*.json, newest per configuration, {machines.join(", ")}, {conds.join("; ")}</>}>
              <p>Folder: <span className="mono">data/proc/reports</span></p>
              <ul className="mono">{rows.map((r) => <li key={r.file}>{r.file}</li>)}</ul>
            </Source>
          </> : <NM text="no live report with a recorded device" />}
        </div>
        <div className="card">
          <CardHead title="Together, and alone" info={EDGE.timings} />
          <div className="table-wrap"><table className="t">
            <thead><tr><th>detector on</th><th>slow loop</th><th className="num">detector <Info e={UI.percentiles}>p50</Info></th><th className="num">model p50</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.file}><td>{r.device}</td><td>{cfgLabel(r)}</td>
                <td className="num"><Val v={r.detect_p50_ms} unit="ms" /></td>
                <td className="num">{r.slow_loop === "stub" ? <span className="muted">no model</span> : <Val v={r.vlm_p50_ms === null ? null : r.vlm_p50_ms / 1000} unit="s" digits={1} />}</td></tr>))}</tbody>
          </table></div>
          <h3 className="subhead">The model alone, warm median</h3>
          {benchLatest.length ? <>
            {benchLatest.map((b) => (
              <div className="kv" key={b.file}><span>{b.model}</span><b><Val v={b.warm_p50_ms === null ? null : b.warm_p50_ms / 1000} unit="s" digits={1} /></b></div>))}
            <p className="source">vlm_bench_*.json, newest per model, {benchConds.join("; ")}</p>
          </> : <NM text="no vlm-bench report" />}
        </div>
      </div>
      <div className="grid g2">
        <div className="card">
          <CardHead title="In the cloud" info={EDGE.cloud} />
          <div className="kv"><span>time per cloud call</span><b><NM text="not measured: no cloud key" /></b></div>
          <div className="kv"><span>cost per cloud call</span><b><NM /></b></div>
          <p className="mt-3 mb-0">The demo does not depend on the cloud.</p>
        </div>
        <div className="card">
          <CardHead title="Windows laptop and Mac" info={EDGE.machines} />
          <div className="kv"><span>Windows 11 figures</span><b><NM text="reports not on this machine" /></b></div>
          <p className="source">{WINDOWS}</p>
        </div>
      </div>
    </div>
  );
}
