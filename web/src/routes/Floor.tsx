// OVERVIEW: watch the run. The player is the stored result of the run (replay, never live); the rail lists the events
// up to the playhead. Other screens seek here with ?t=<scene s>&follow=<cam:track,...>.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { useApi, type EventRow, type MapData, type Overlays } from "../lib/api";
import { cam, reasonText, sentence, typeName } from "../lib/format";
import { floorMap, modeSentence, overview, OVERVIEW } from "../lib/explain/overview";
import { UI } from "../lib/explain/ui";
import { useRun } from "../lib/run";
import Player, { type Seek } from "../player/Player";
import { SiteMap, type MapLayers } from "../charts/charts";
import { Info } from "../components/Info";
import { CardHead, Chip, Empty, ErrorPanel, Hero, Loading, Stat, SwatchToggle, Tabs, Tentative, Verdict } from "../components/ui";

type Filter = "all" | "sent" | "incidents";

export default function Floor() {
  const { run, api } = useRun();
  const [params] = useSearchParams();
  // A run being written right now (PLAY) is re-read every 2 s; a finished one is read once.
  const running = !!run && !run.finished && !run.interrupted;
  const overlays = useApi<Overlays>(api("/overlays"), running ? 2000 : undefined);
  const events = useApi<EventRow[]>(api("/events"), running ? 2000 : undefined);
  const [view, setView] = useState<"cameras" | "map">("cameras");
  const [filter, setFilter] = useState<Filter>("all");
  const fps = run?.fps ?? 5;
  const initial = useMemo<Seek>(() => ({
    frame: Math.round(Number(params.get("t") ?? 0) * fps),
    follow: (params.get("follow") ?? "").split(",").filter(Boolean),
    id: 0,
    play: false,
  }), [params, fps]);
  const [seek, setSeek] = useState<Seek>(initial);
  const [frame, setFrame] = useState(initial.frame);
  // A link to another moment while this page is open (the guided tour) moves the player too.
  useEffect(() => { setSeek({ ...initial, id: Date.now() }); }, [initial]);
  // While the run is being written, the player follows the newest frame the agents have processed.
  const head = useMemo(() => Math.max(-1, ...Object.values(overlays.data ?? {}).flatMap((f) => Object.keys(f).map(Number))),
                       [overlays.data]);
  useEffect(() => {
    if (running && head >= 0) setSeek({ frame: head, follow: [], id: Date.now() });
  }, [running, head]);

  if (!run) return <Empty title="No run">No run is stored in this database. Build one with <span className="mono">main.py precompute</span>.</Empty>;
  const now = frame / fps;
  const all = events.data ?? [];
  const shown = all
    .filter((e) => filter === "all" || (filter === "sent" ? e.route === "local" || e.route === "cloud" : !!e.incident_id))
    .filter((e) => e.t_start <= now)
    .sort((a, b) => b.t_start - a.t_start)
    .slice(0, 12);
  const jump = (e: EventRow) => setSeek({ frame: Math.round(e.t_start * fps), follow: e.tracks, id: Date.now() });

  return (
    <>
      <Hero title="Overview" info={overview(run, running)}
            aside={<div className="figures">
              <Stat k="events" v={run.counts.events} />
              <Stat k="sent to a model" v={run.counts.sent} />
              <Stat k="verdicts" v={run.counts.verdicts} />
              <Stat k={<span className="titled">incidents<Info e={OVERVIEW.counts} /></span>} v={run.counts.incidents} />
            </div>}>
        {modeSentence(run, running)}
        {run.recorded_answers && run.replay && <> No model is called: {run.replay.replayed} of {run.replay.recorded} recorded answers were used, and {run.replay.not_recorded} request(s) had no recorded answer.</>}
      </Hero>

      <div className="deck">
        <div className="wall">
          <div className="swap" style={{ display: view === "cameras" ? "block" : "none" }}>
            {overlays.error ? <><ViewToggle view={view} setView={setView} /><ErrorPanel error={overlays.error} what="the track boxes could not be loaded" /></>
              : !overlays.data ? <><ViewToggle view={view} setView={setView} /><Loading what="Loading frames" /></>
              : <Player cams={run.cameras} frames={run.frames} overlays={overlays.data} fps={fps} srcSize={run.src_size}
                        seek={seek} onFrame={setFrame} tools={<ViewToggle view={view} setView={setView} />} />}
          </div>
          {view === "map" && <FloorMap now={now} tools={<ViewToggle view={view} setView={setView} />}
                                       onTime={(t) => setSeek({ frame: Math.round(t * fps), follow: [], id: Date.now() })} />}
        </div>

        <aside className="board card" data-tour="alerts" aria-label="Alerts up to the moment on screen">
          <CardHead title={`Alerts up to ${now.toFixed(1)} s`} info={OVERVIEW.alerts} />
          <Tabs small label="Filter alerts" value={filter} onChange={setFilter}
                tabs={[{ id: "all", label: "All" }, { id: "sent", label: "Sent to a model" }, { id: "incidents", label: "In incidents" }]} />
          {events.error ? <ErrorPanel error={events.error} what="the events could not be loaded" />
            : !events.data ? <Loading />
            : shown.length === 0 ? <Empty title="No alert yet">Nothing of this kind before {now.toFixed(1)} s.{running ? " The run is still going." : " Press Play to start the cameras."}</Empty>
            : <div className="rail">
              {shown.map((e) => (
                <div key={e.event_id} className="row">
                  <span className="t">{e.t_start.toFixed(1)}</span>
                  <div>
                    <div className="headline mb-0">
                      <span className="what">{sentence(typeName(e.type))}, {cam(e.camera)}</span>
                      <span className="chips">
                        <button className="linkish" onClick={() => jump(e)}
                                aria-label={`Show ${e.t_start.toFixed(1)} s on the cameras and follow ${e.tracks.join(", ")}`}>Show</button>
                        <Link className="linkish" to={`/events/${e.event_id}`} viewTransition>Details</Link>
                      </span>
                    </div>
                    <div className="chips meta">
                      <Chip kind={`p${e.priority}` as "p1"}><Info e={UI.priority}>P{e.priority}</Info></Chip>
                      {e.route === "local" || e.route === "cloud" ? <Verdict v={e.verdict} /> : <Chip>{reasonText(e.reason_code ?? "no_decision")}</Chip>}
                      {e.incident_id && <Tentative />}
                    </div>
                  </div>
                </div>
              ))}
            </div>}
        </aside>
      </div>
    </>
  );
}

type View = "cameras" | "map";
function ViewToggle({ view, setView }: { view: View; setView: (v: View) => void }) {
  return (
    <div className="viewtoggle" role="group" aria-label="View">
      <button aria-pressed={view === "cameras"} onClick={() => setView("cameras")}>Cameras</button>
      <button aria-pressed={view === "map"} onClick={() => setView("map")}>Map</button>
    </div>
  );
}

const LAYERS: { key: keyof MapLayers; label: string; colors: string[]; dashed?: boolean }[] = [
  { key: "points", label: "Ground points: person, other class", colors: ["var(--series-1)", "var(--series-4)"] },
  { key: "tracks", label: "Floor paths (G number)", colors: ["var(--series-1)"] },
  { key: "links", label: "Incident links", colors: ["var(--tentative)"], dashed: true },
];

function FloorMap({ now, onTime, tools }: { now: number; onTime: (t: number) => void; tools: ReactNode }) {
  const { api, run } = useRun();
  const [layers, setLayers] = useState<MapLayers>({ points: true, tracks: true, links: true });
  const map = useApi<MapData>(api("/map"));
  const span = run ? Math.max(...Object.values(run.frames), 1) / run.fps : 60;
  if (map.error) return <>{tools}<ErrorPanel error={map.error} what="the site map could not be drawn" /></>;
  if (!map.data) return <>{tools}<Loading what="Loading map" /></>;
  const hasTracks = !!map.data.global_tracks;
  return (
    <div className="player swap">
      <SiteMap data={map.data} now={now} layers={layers} />
      <div className="under">
        <div className="bar">
          <input type="range" min={0} max={span} step={0.2} value={now} aria-label="Map time"
                 onChange={(e) => onTime(+e.target.value)} />
          <span className="clock">{now.toFixed(1)} s</span>
          {tools}<Info e={floorMap(map.data)} />
        </div>
        <div className="cluster mt-3" role="group" aria-label="Map layers and legend">
          {LAYERS.filter((l) => l.key !== "tracks" || hasTracks).map((l) => (
            <SwatchToggle key={l.key} on={layers[l.key]} label={l.label} colors={l.colors} dashed={l.dashed}
                          onClick={() => setLayers((v) => ({ ...v, [l.key]: !v[l.key] }))} />))}
          <Tentative />
        </div>
        <p className="source">Ground positions from {map.data.source}, every {map.data.every_n_frames}th frame.{" "}
          {hasTracks ? "Floor paths are joined by position, with no appearance re-identification (D-066)." : "This run stored no floor-plane tracks."}</p>
      </div>
    </div>
  );
}
