import { useCallback, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { UI } from "../lib/explain/ui";
import { modeLabel, useRun } from "../lib/run";
import { useTheme } from "../lib/theme";
import { Info, Pop } from "./Info";
import Tour from "./Tour";
import { Chip, ErrorBoundary, ErrorPanel, Loading, NM } from "./ui";

const PAGES = [
  { to: "/", label: "Overview", end: true },
  { to: "/incidents", label: "Incidents" },
  { to: "/ask", label: "Query" },
  { to: "/agents", label: "Pipeline" },
  { to: "/scoreboard", label: "Evaluation" },
  { to: "/how", label: "System design" },
];

export default function Shell() {
  const { meta, runId, run, setRunId, error, loading, projector, setProjector, play, startPlay, playError } = useRun();
  const loc = useLocation();
  const mode = modeLabel(run);
  const [theme, setTheme] = useTheme();
  const [tour, setTour] = useState(false);
  const tourBtn = useRef<HTMLButtonElement>(null);
  const endTour = useCallback(() => { setTour(false); tourBtn.current?.focus(); }, []);
  return (
    <>
      <header className="topbar">
        <div className="brand">Multi-Camera Analytics</div>
        <nav className="nav" aria-label="Main navigation">
          {PAGES.map((s) => (
            <NavLink key={s.to} to={s.to} end={s.end} viewTransition className={({ isActive }) => (isActive ? "active" : "")}>{s.label}</NavLink>
          ))}
        </nav>
        <div className="spacer" />
        <button ref={tourBtn} className="barbtn solid" onClick={() => setTour(true)}>Guided tour</button>
        <button className="barbtn" aria-pressed={projector} onClick={() => setProjector(!projector)}>Presentation mode</button>
        <button className="barbtn" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? "Light theme" : "Dark theme"}</button>
      </header>

      <div className="hud" data-tour="mode" role="status" aria-label="What this screen shows">
        <span className={`cart ${mode.realtime ? "realtime" : ""}`}>{mode.text}</span>
        {run ? <>
          <span className="item">{run.condition
            ? <Chip kind={run.condition.startsWith("controlled") ? "ok" : "warn"}>{run.condition}</Chip> : <NM text="condition not recorded" />}<Info e={UI.condition} /></span>
          <span className="item"><span className="k">Detector</span>{run.detector ? <span className="mono">{run.detector}</span> : <NM text="not recorded" />}</span>
          <span className="item"><span className="k">Model answers</span>{run.recorded_answers ? "replayed from a recording" : run.models.join(", ") || "no model answered"}</span>
          {!run.machine && <NM text="machine not recorded" />}
          <Pop className="linkish" trigger="Run details" label="Run details">
            <h4>This run</h4>
            <div className="kv"><span>Run</span><b>{run.run_id}</b></div>
            <div className="kv"><span>Machine</span><b>{run.machine ?? <NM text="not recorded" />}</b></div>
            <div className="kv"><span>Slow loop</span><b>{run.models.join(", ") || "no model answered"}</b></div>
            <div className="kv"><span>Database</span><b>{meta?.db}</b></div>
            {run.code_version && <div className="kv"><span>Code version</span><b>{run.code_version}</b></div>}
          </Pop>
        </> : <span className="muted">{meta?.problem ?? (loading ? "Loading…" : "No run selected")}</span>}
        <div className="spacer" />
        {meta && meta.runs.length > 1 && (
          <label>
            <span className="sr-only">Run</span>
            <select value={runId ?? ""} onChange={(e) => setRunId(e.target.value)}>
              {[...meta.runs].reverse().map((r) => <option key={r.run_id} value={r.run_id}>{r.run_id}</option>)}
            </select>
          </label>
        )}
        {play?.enabled && <PlayControls running={play.running} mode={play.mode ?? null} exit={play.exit_code ?? null}
                                         log={play.log ?? null} error={playError} start={startPlay} />}
      </div>

      <main className="page">
        {error ? <>
            <ErrorPanel error={error} what="the run could not be loaded" hint="The Evaluation page reads report files only and still works." />
            {/* the Evaluation page reads report files only, so it still works without the database */}
            {loc.pathname === "/scoreboard" && <div className="section"><ErrorBoundary resetKey={loc.pathname}><Outlet /></ErrorBoundary></div>}
          </>
          : loading && !run && !meta?.problem ? <Loading what="Loading the run" />
          : <ErrorBoundary resetKey={loc.pathname}><Outlet /></ErrorBoundary>}
      </main>
      {tour && <Tour onEnd={endTour} />}
    </>
  );
}

/** PLAY (D-064): starts a new run in this demo session's database. REPLAY is the default demo: the recorded scene
 *  through the real agents at scene speed with recorded model answers (offline). LIVE decodes the video files through
 *  YOLO and the local model. The new run is selected when it appears; the status strip names its mode. */
function PlayControls({ running, mode, exit, log, error, start }: {
  running: boolean; mode: string | null; exit: number | null; log: string | null; error: Error | undefined;
  start: (mode: "replay" | "live") => Promise<void>;
}) {
  return (
    <div className="play" role="group" aria-label="Start a run">
      {running
        ? <span className="play-state" aria-live="polite"><span className="dot" aria-hidden />{mode === "live" ? "Live run" : "Replay"} running</span>
        : <>
            <button className="btn primary" onClick={() => start("replay")}>Play replay</button>
            <button className="btn" onClick={() => start("live")}>Run live</button>
            <Info e={UI.playReplay} />
          </>}
      {!running && exit != null && exit !== 0 && <Chip kind="warn">last run stopped (exit {exit}; see {log})</Chip>}
      {error && <Chip kind="warn">{error.message}</Chip>}
    </div>
  );
}
