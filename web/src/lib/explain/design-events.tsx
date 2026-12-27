// System design, sections 1-5: from camera frames to the event the Router chose.
import type { Explain } from "../../components/Info";

export const DESIGN = {
  // ---------------------------------------------------------------- 1. Why this design
  calculator: {
    title: "How this is calculated",
    plain: "Compare how fast pictures arrive with how fast the model can answer them. If more arrive than it can answer, a queue builds up and every answer comes later than the one before.",
    detail: <>
      <p>Arriving per second = cameras x frames per second. Answered per second = calls at once / seconds per call. Last answer = frames x seconds per call / calls at once.</p>
      <p>The defaults come from this run (cameras, frames per second, video length) and from measured call times (this run's routing log, or a vlm-bench report). The results are calculated, never measured. The third bar is measured: this run's stored event candidates divided by the length of its video. The scale is logarithmic.</p>
    </>,
  },
  callTimes: {
    title: "Measured call times",
    plain: "How long one question to the model really took when it was measured. Pick one to use it in the calculation.",
    detail: "The median of this run's answered local model calls, if it made any, and the warm median of the newest vlm-bench report for each model. A replayed answer is not a model call, so it is never offered here.",
  },
  instead: {
    title: "What the system does instead",
    plain: "Simple rules watch the video and note when something changes. Only the changes worth a closer look go to the model.",
    detail: "The fast loop asks no model. It turns tracks into event candidates with rules (agents/trigger_agent.py), and the Router sends a model only the ones worth a call (agents/router_agent.py). \"Checked\" counts the events with a stored verdict from the Verifier.",
  },

  // ---------------------------------------------------------------- 2. The two loops
  queue: {
    title: "Queues between agents",
    plain: "Agents never call each other. Each one leaves its message in the next one's queue, which has a fixed length. The rule says what happens when the queue is full.",
    detail: <>
      <p>Channels, lengths and rules are read from CHANNELS in infrastructure/event_bus.py. "Drop oldest" removes the oldest message, "drop lowest priority" gives up the least urgent one, and "block" makes the sender wait. Only slow-loop senders ever wait.</p>
      <p>Perception reads its pictures from the frames channel, which is outside the six agents. Memory publishes nothing on the bus: it writes rows to SQLite.</p>
    </>,
  },
  message: {
    title: "A stored message",
    plain: "What this agent really passed on for one event of this run, exactly as it was stored.",
    detail: "The event is the one traced in \"Follow one event\"; its hops are in trace_hops. A message type that is not stored whole shows the stored row with the same facts and says so.",
  },

  // ---------------------------------------------------------------- 3. Perception
  frame: {
    title: "The frame",
    plain: "One picture from one camera, as the system received it. Move the slider to choose another moment.",
    detail: "A frame extracted from the recorded video at the run's working frame rate.",
  },
  detections: {
    title: "The detector's boxes",
    plain: "The detector looks at this one picture and draws a box around each object it finds. The number says how sure it is, from 0 to 1. It remembers nothing from the picture before.",
    detail: "Raw detections from the recorded perception run that this run replays, before any tracking (services/detector.py). Boxes below the confidence floor are never reported.",
  },
  tracks: {
    title: "Tracks",
    plain: "The tracker joins the boxes from one picture to the next, so an object usually keeps its number. If it is hidden for too long it can come back with a new one. It matches where the boxes are; it does not recognise anyone.",
    detail: "ByteTrack ids, per camera (services/tracker.py). A dashed box is a track the tracker has lost for now and is still holding.",
  },
  filmstrip: {
    title: "The same number over time",
    plain: "The same camera at moments one second apart, with the chosen one outlined. An object that keeps its number and colour is being followed as one object.",
    detail: "Track boxes from track_observations of this run. Colours follow the track number.",
  },
  confidence: {
    title: "Confidence floor",
    plain: "How sure the detector must be before a box counts at all. Lower finds more objects but also more mistakes.",
    detail: "The detector_conf setting stored with the recorded perception run.",
  },
  detector: {
    title: "The detector's settings",
    plain: "Which detector found the objects, how it was set up, and how long it took when it was measured.",
    detail: "Settings from the meta.json of the recorded perception run this run replays. The timing is from that run's own report, not from the replay. A batch is one picture from every camera.",
  },

  // ---------------------------------------------------------------- 4. Trigger
  coordinates: {
    title: "Inside or outside",
    plain: "Each dot is where the tracked object stood in one frame. The rule asks whether that point is inside the marked area.",
    detail: "The point is the bottom-centre of the track's box, tested with the same point-in-polygon function the Trigger runs. Large dots are up to the end of the event, small ones after it. The zone polygon is part of the clip set's scene, in working-resolution pixels; the path is track_observations of this run.",
  },

  // ---------------------------------------------------------------- 5. Triage
  flow: {
    title: "How the Router decides",
    plain: "Read it from left to right. The Router runs a few quick checks on each event, and the first one that fails stops it: it is too old, its track is too unclear, or the model was just asked about the same object.",
    detail: <>
      <p>First routing decision per event, then the later decision or answer for each one sent. The rules, in order, are in agents/router_agent.py: too old (stale), too uncertain a track (low_track_quality), the same track just asked about (coalesced), then which backend.</p>
      <p>The thresholds are settings in config.py (router_*), not numbers chosen for this screen.</p>
    </>,
  },
  arrival: {
    title: "Sent against answered",
    plain: "The gap between the two lines is work waiting for the model. When the queue is full, a new request is refused unless it is more urgent than one already waiting, which then gives up its place.",
    detail: "Cumulative events in wall-clock seconds since the first send: routing_decisions.decided_wall for sends and refusals, reasoning_results.created_wall for answers.",
  },
  byPriority: {
    title: "Who gets the model's time",
    plain: "A lower number is more urgent. When the queue is full, the most urgent requests keep their place and the least urgent are refused or pushed out.",
    detail: "The rule belongs to the reasoning_requests channel. The table counts distinct events per priority in the run's routing log (run_artifacts.routing_log).",
  },
} satisfies Record<string, Explain>;

export function busReplay(stepped: boolean): Explain {
  return {
    title: "What you are watching",
    plain: "Every circle is one real message from this run, moving from one agent to the next. A cross is a message that was turned away because the queue was full. The numbers count messages so far. Click an agent to see its job.",
    detail: <>
      <p>Each mark is one bus_log row: one publish into one consumer's queue. The time a mark takes to cross a line is for display only, not a measurement.</p>
      <p>{stepped
        ? "The clock is the run's processing clock: in a stepped replay perception waits for each frame, so this is not camera time."
        : "The clock is the run's own clock."} Queue depth over time is not stored in the bus log, so it is not drawn.</p>
    </>,
  };
}

/** The four Trigger rules; the values themselves are read from the settings and shown on the page. */
export const RULE_INFO: Record<string, Explain> = {
  appearance: {
    title: "Appearance",
    plain: "Something new is in view. The rule waits for a few frames first, so a flicker of the detector does not count.",
    detail: "Fires when a new track has been matched for long enough to be real (min_frames within the event window) and was not there at the start: tracks in a camera's first frame are pre-existing, not appearances. An empty class_filter means any class.",
  },
  disappearance: {
    title: "Disappearance",
    plain: "Something has left the view. The rule waits, because an object hidden for a moment is not gone.",
    detail: "Fires when a confirmed track (seen in at least min_frames frames) has gone unmatched for gone_after_frames of its camera's processed frames. That is the tracker's own buffer, so a short occlusion never fires. It counts frames, not seconds, so frames dropped in realtime are not counted as unmatched (D-045).",
  },
  zone: {
    title: "Zone entry and exit",
    plain: "Something crossed the edge of a marked area. It must stay across for a few frames, because boxes shake a little at the edge.",
    detail: "The track's bottom-centre (where it stands) must be on the new side for confirm_frames frames in a row, and only a track first seen on the other side can cross: one born inside a zone has not entered it.",
  },
  stationary: {
    title: "Standing still",
    plain: "Something has stopped moving. How much movement is allowed depends on how big the object looks, so near and far objects are treated alike.",
    detail: "Fires when every bottom-centre within dwell_s seconds stays within eps_frac x the median box height of their mean position. The event is stored when the still period ends and spans all of it.",
  },
};

export function lanes(windowS: number): Explain {
  return {
    title: "Tracks and events",
    plain: "Each bar is one object, from when it was first seen to when it was last seen. Each mark is an event a rule raised about it. Click a mark to open the event.",
    detail: `Bars: first to last observation of each track (tracks table). Marks: each candidate at the scene time its rule fired (events.detected_unix). Every transition event spans event_window_s = ${windowS} s. Code: agents/trigger_agent.py.`,
  };
}
