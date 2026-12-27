// Overview: the camera wall, the alert board and the floor map.
import type { MapData, Run } from "../api";
import type { Explain } from "../../components/Info";

/** One sentence that says what is being shown. Never a live feed unless it is one (CLAUDE.md). */
export function modeSentence(run: Run, running: boolean): string {
  if (run.live) return running
    ? "Live run: the video files are being processed now, at normal speed."
    : "A recording of a live run, not a live feed.";
  return running ? "A replay is running now. This is a recording, not a live feed." : `A recording of ${run.cameras.length} warehouse cameras, not a live feed.`;
}

export function overview(run: Run, running: boolean): Explain {
  const r = run.replay;
  const how = run.live
    ? running ? "The video files go through YOLO and the local model on this machine at 1x. The player follows the newest processed frame."
      : "The video files went through YOLO and the local model at 1x; the page plays back the rows that run stored."
    : run.playback_mode === "stepped"
      ? "Stepped replay: every frame was processed, however long it took, and the stored result is played back here."
      : running ? "The recorded scene goes through the real agents at scene speed. The player follows the newest processed frame."
        : "Realtime replay: the recorded scene went through the real agents at scene speed; the page plays back the rows that run stored.";
  return {
    title: "What you are looking at",
    plain: `${run.cameras.length} cameras film the same warehouse floor. The system finds people and objects, notices when something changes, and asks an AI model about the few changes that matter.`,
    detail: <>
      <p>{how}</p>
      {run.recorded_answers && <p>No model is called: the model answers are replayed from a recording.
        {r ? ` ${r.replayed} of ${r.recorded} recorded answers were used; ${r.not_recorded} request(s) had no recorded answer and were skipped and counted, never invented.` : ""}</p>}
    </>,
  };
}

export const OVERVIEW = {
  counts: {
    title: "From events to incidents",
    plain: "Simple rules raise the events. Some are sent to the model, and its answers are checked. Separately, a departure on one camera and an arrival on another are joined into an incident when they fit together.",
    detail: "Counts are read from this run's stored rows. A verdict is the Verifier's check of a model answer against the recorded tracks.",
  },
  player: {
    title: "The camera wall",
    plain: "Every camera, locked to the same moment. Each box is an object the system is tracking. Click a box to follow it.",
    detail: <>
      <p>Boxes are the tracks stored for this run; a dashed box is a track that was lost for a moment. G numbers are floor-plane tracks, identity tentative.</p>
      <p>Space plays and pauses; the left and right arrow keys step one frame.</p>
    </>,
  },
  alerts: {
    title: "The alert board",
    plain: "Everything the rules noticed up to the moment on screen, newest first. An alert is not yet a problem. The Router sends only some of them to the model, and each of the others says why it was skipped.",
    detail: "P1 zone entry or exit, P3 stationary, P5 appearance or disappearance. Move to the event to see it on the cameras; open it for the rule, the routing decision, the model's words and the check.",
  },
} satisfies Record<string, Explain>;

export function floorMap(map: MapData): Explain {
  const merge = map.ground_config?.merge_m, sum = map.ground_summary;
  return {
    title: "The floor map",
    plain: "The same scene from above. Each line is a path that is probably one person's, pieced together from the cameras by position. One person can be split over several lines.",
    detail: <>
      <p>Foot points are projected to the ground with {map.source}, every {map.every_n_frames}th frame; the last 3 s are bright.</p>
      {map.global_tracks
        ? <p>Views from different cameras{merge != null ? ` within ${merge} m` : ""} at the same instant are joined, with no appearance re-identification (D-066){sum
            ? `; ${sum.global_tracks} tracks came from ${sum.local_tracks} per-camera person tracks` : ""}.</p>
        : <p>This run stored no floor-plane tracks.</p>}
      <p>Dashed links join the events of one incident. They are never an identity claim.</p>
    </>,
  };
}
