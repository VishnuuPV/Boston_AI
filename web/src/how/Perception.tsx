// Section 3, Perception: one real frame through the fast loop. Raw frame, the detector's boxes with their
// confidences, tracks with ByteTrack ids, the same ids across a filmstrip, then the SceneState as stored. The raw
// detections come from the recorded perception run this run replays (its SceneState files); a run without that
// file shows the stored tracks and says the raw detections are not stored.
import { useState } from "react";
import { useApi, type How, type HowPerception, type Num } from "../lib/api";
import { DESIGN } from "../lib/explain/design-events";
import { UI } from "../lib/explain/ui";
import { cam, sentence } from "../lib/format";
import { classToken } from "../lib/theme";
import { useRun } from "../lib/run";
import { Info } from "../components/Info";
import { CardHead, Chip, ErrorPanel, Loading, NM, Source, Val } from "../components/ui";
import { FrameBoxes, trackColor } from "./FrameBoxes";

const setting = (v: string | Num) => v ?? <NM text="not recorded" />;

export default function Perception({ how }: { how: How }) {
  const { api, run } = useRun();
  const fps = run?.fps ?? 1;
  const def = how.tour.events.find((e) => e.event_id === how.tour.default);
  const [camera, setCamera] = useState(def?.camera ?? run?.cameras[0] ?? "");
  const [frame, setFrame] = useState(def ? Math.round(def.t_start * fps) : 0);
  const [draft, setDraft] = useState(frame);
  const p = useApi<HowPerception>(camera ? api(`/how/perception?camera=${encodeURIComponent(camera)}&frame=${frame}`) : null);
  if (!run) return null;
  const have = run.frames[camera];
  const max = Math.max(0, (have || 1) - 1);
  const size = run.src_size;
  const d = p.data;
  const lost = d ? d.tracks.filter((t) => t.state === "lost").length : 0;

  return (
    <div className="grid">
      <div className="card">
        <CardHead title="One frame, from picture to tracks">
          <div className="viewtoggle" role="group" aria-label="Camera">
            {run.cameras.map((c) => <button key={c} aria-pressed={c === camera} onClick={() => setCamera(c)}>{sentence(cam(c))}</button>)}
          </div>
        </CardHead>
        <label className="cluster mb-4">
          <span>Frame {draft}, at {(draft / fps).toFixed(1)} s</span>
          <input className="scrub" type="range" min={0} max={max} value={draft} aria-label="Frame"
                 onChange={(e) => setDraft(+e.target.value)} onPointerUp={() => setFrame(draft)} onKeyUp={() => setFrame(draft)} />
        </label>
        {p.error ? <ErrorPanel error={p.error} /> : !d ? <Loading /> : <>
          <div className="grid g3">
            <div><div className="step-k titled">1. The frame<Info e={DESIGN.frame} /></div>
              <FrameBoxes camera={camera} frame={frame} have={have} size={size} tag={`${sentence(cam(camera))}, frame ${frame}`} /></div>
            <div><div className="step-k titled">2. The detector's boxes<Info e={DESIGN.detections} /></div>
              {d.detections
                ? <FrameBoxes camera={camera} frame={frame} have={have} size={size}
                              boxes={d.detections.map((x) => ({ ...x.bbox, label: `${x.label} ${x.confidence.toFixed(2)}`, color: `var(--${classToken(x.label)})` }))} />
                : <div className="framebox empty-frame"><NM text="raw detections are not stored for this run" /></div>}
            </div>
            <div><div className="step-k titled">3. Tracks with their ids<Info e={DESIGN.tracks} /></div>
              <FrameBoxes camera={camera} frame={frame} have={have} size={size}
                          boxes={d.tracks.map((t) => ({ x1: t.bbox[0], y1: t.bbox[1], x2: t.bbox[2], y2: t.bbox[3],
                            label: `#${t.track_id.split(":")[1]} ${t.label}`, color: trackColor(t.track_id), dashed: t.state === "lost" }))} /></div>
          </div>
          <p className="mt-4 mb-0">
            {d.detections && <>The detector found <b>{d.detections.length}</b> object{d.detections.length === 1 ? "" : "s"} in this frame. </>}
            The tracker carries <b>{d.tracks.length}</b> track{d.tracks.length === 1 ? "" : "s"}
            {lost > 0 && <>, of which <b>{lost}</b> {lost === 1 ? "is" : "are"} lost for now (dashed box)</>}.
          </p>
          <p className="source">{d.detections ? <>Boxes from <span className="mono">{d.file}</span>, recorded; tracks</> : "Tracks"} from track_observations of this run</p>
        </>}
      </div>

      {d && <div className="card">
        <CardHead title="The same ids, one second apart" info={DESIGN.filmstrip} />
        <div className="filmstrip">
          {d.filmstrip.map((f) => (
            <div key={f.frame} className={f.frame === frame ? "now" : ""}>
              <FrameBoxes camera={camera} frame={f.frame} have={have} size={size} tag={`${f.t_s.toFixed(1)} s`}
                          boxes={f.tracks.map((t) => ({ x1: t.bbox[0], y1: t.bbox[1], x2: t.bbox[2], y2: t.bbox[3],
                            label: `#${t.track_id.split(":")[1]}`, color: trackColor(t.track_id), dashed: t.state === "lost" }))} />
            </div>))}
        </div>
        <p className="source">track_observations of this run</p>
      </div>}

      {d && <div className="split">
        <div className="card">
          <CardHead title="The message it passes on" info={UI.sceneState} />
          <pre className="code">{JSON.stringify(d.scene_state ?? d.tracks, null, 2)}</pre>
          {d.scene_state
            ? <p className="source">SceneState as stored in <span className="mono">{d.file}</span>, frame {frame}</p>
            : <p className="source"><NM text="SceneState not stored whole for this run" /> These are the tracks it carried, from track_observations.</p>}
        </div>
        <div className="card">
          <CardHead title="The detector" info={DESIGN.detector} />
          {d.detector ? <>
            <div className="kv"><span>weights</span><b>{setting(d.detector.weights)}</b></div>
            <div className="kv"><span>input size</span><b>{setting(d.detector.imgsz)}</b></div>
            <div className="kv"><span><Info e={DESIGN.confidence}>confidence floor</Info></span><b>{setting(d.detector.conf)}</b></div>
            <div className="kv"><span>device</span><b>{setting(d.detector.device)}</b></div>
            <div className="kv"><span>tracker settings</span><b>{setting(d.detector.tracker)}</b></div>
          </> : <NM text="the detector settings of this run's perception are not stored" />}
          <div className="subhead">Measured in the recorded perception run</div>
          {d.timing ? <>
            <div className="kv"><span>one batch of {run.cameras.length} frames, <Info e={UI.percentiles}>median</Info></span><b><Val v={d.timing.detect_p50_ms} unit="ms" /></b></div>
            <div className="kv"><span>99th percentile</span><b><Val v={d.timing.detect_p99_ms} unit="ms" /></b></div>
            <div className="chips mt-3">
              <Chip kind={d.timing.condition.startsWith("controlled") ? "ok" : "warn"}>{d.timing.condition}</Chip><Info e={UI.condition} /></div>
          </> : <NM text="no perception report for this run" />}
          <Source summary={[d.detector?.source, d.timing?.file].filter(Boolean).join(", ") || "No stored source"}>
            {d.detector && <p>Settings: <span className="mono">{d.detector.source}</span>, the recorded perception run.</p>}
            {d.timing && <p>Timing: <span className="mono">{d.timing.file}</span>.</p>}
            <p>Code: agents/perception_agent.py, services/detector.py, services/tracker.py.</p>
          </Source>
        </div>
      </div>}
    </div>
  );
}
