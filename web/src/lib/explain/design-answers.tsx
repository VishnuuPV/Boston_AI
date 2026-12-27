// System design, sections 6 to 10: Reasoner and Verifier, Memory and Query, Across cameras, Edge and cloud, Follow one event.
import type { HowChannel, HowCorrelation, HowReasoning, MapData } from "../api";
import type { Explain } from "../../components/Info";

const orNot = (v: number | null | undefined, unit = "") => (v === null || v === undefined ? "not recorded" : `${v}${unit}`);

// ------------------------------------------------------------------ 6 Reasoner and Verifier
export const REASON = {
  event: {
    title: "One real question and its answer",
    plain: "Pick an event that reached the AI model. You see the pictures it was shown, what it was asked, what it replied and how each statement was checked.",
    detail: "Only events of this run that reached a model and a Verifier are listed. The reply is shown exactly as stored. Files: agents/reasoner_agent.py, agents/verifier_agent.py. Rows: reasoning_results, verification_results.",
  },
  asked: {
    title: "What the model was asked",
    plain: "The model gets the same standing instructions every time, then a question that fits the kind of event, then a few facts the system already knows. A model that can only write plain text gets the question alone.",
    detail: "The system prompt and the question are read from the code, for the mode this run used. The last part, \"Known from tracking\", holds the kind of event, the camera, why the rule fired, the times and any zone; it is not stored per request, so it cannot be shown here.",
  },
  checks: {
    title: "How the claims are checked",
    plain: "The reply is split into single statements, and each is compared with what the tracker recorded. What the model says it sees is kept apart from what it concludes from it.",
    detail: "Observations are what the model says it sees; inferences are what it concludes. The Verifier checks each claim's camera, time, track, label and count against the tracks recorded in those frames, with no model call. An inference is checked the same way but is never more than uncertain. The Verifier never edits the reply.",
  },
} satisfies Record<string, Explain>;

export function framesSent(s: HowReasoning): Explain {
  return {
    title: "The frames sent",
    plain: "The model never watches the video. It is shown only these still pictures from the moment of the event.",
    detail: `The long edge is scaled to ${orNot(s.image_long_edge_px, " px")} (vlm_image_long_edge_px). The local model takes at most ${orNot(s.max_frames)} per question (vlm_local_max_images).`,
  };
}

// ------------------------------------------------------------------ 7 Memory and Query
export const MEMORY = {
  ask: {
    title: "How a question is answered",
    plain: "The question becomes a search of the stored records, and the answer is built only from what the search finds. One of the two examples asks about a camera that does not exist, to show what happens when there is nothing to find.",
    detail: "services/chatbot_service.py reads the question into filters, runs the SQL and builds the answer from the rows. The phrasing model is switched off on this page. With no matching rows no model is called and nothing is made up. agents/memory_agent.py writes the rows.",
  },
  tables: {
    title: "What Memory stores",
    plain: "What the agents did is written as rows in one database file. The pages about this run read those rows.",
    detail: "Row counts per table for the selected run. The scale is logarithmic, because some tables hold far more rows than others. Tables with no rows are listed in words, not drawn.",
  },
} satisfies Record<string, Explain>;

// ------------------------------------------------------------------ 8 Across cameras
export function siteMap(map: MapData): Explain {
  return {
    title: "The site, from above",
    plain: "The warehouse floor with the cameras on it. The dots show where people and objects were tracked. The dashed outline is floor that at least two cameras can see.",
    detail: `Cameras and headings come from ${map.source}. Dots are tracks projected to the floor through each camera's homography, every ${map.every_n_frames}th frame. Amber dashed lines are the stored incidents.${map.global_tracks ? " Lines with a G number are floor-plane tracks, identity tentative." : ""}`,
  };
}

export function linkRules(c: HowCorrelation): Explain {
  const k = c.config;
  return {
    title: "How a link is made",
    plain: "When someone leaves one view and someone appears in another, the system asks whether a person could have walked that distance in that time. A plausible walk is evidence, not identity, so every link stays tentative.",
    detail: <>
      <p>Group: disappearances (and, separately, appearances) of the same class on cameras that see a common patch of floor, within {k.window_s} s
        and {k.group_m} units of each other, count as one departure (or one arrival).</p>
      <p>Check the walk: an arrival can follow a departure if the distance fits a walk between {k.speed_min_mps} and {k.speed_max_mps} units/s over
        the gap, give or take {k.slack_m} units for projection error.</p>
      <p>One to one: each departure gets at most one arrival, picked so the walks are closest to {k.speed_nominal_mps} units/s overall, so links
        cannot chain.</p>
      <p>The system never compares how two tracks look. Settings: {c.source}, the defaults; none was set against the answer key (D-045).</p>
    </>,
  };
}

export const ACROSS = {
  window: {
    title: "Which walks are plausible",
    plain: "Each dot is one link: how long the gap was, and how far apart the two sightings were. Inside the green band, a person could have walked it. Click a dot to read that link.",
    detail: "The band is computed from the link settings. A dot is a stored incident's gap (arrival minus departure) and ground distance in calibration units, both read from its stored rationale.",
  },
} satisfies Record<string, Explain>;

// ------------------------------------------------------------------ 9 Edge and cloud
export const EDGE = {
  shared: {
    title: "Detector and model on one machine",
    plain: "The video plays at normal speed while the detector and the AI model work side by side. A dropped frame is one the detector had no time to look at.",
    detail: "Real video at 1x with the detector and the slow loop running together. With \"stub\" there is no model; the other groups run a local vision-language model through Ollama next to the detector. The newest live report per configuration is shown (data/proc/reports/live_*.json).",
  },
  timings: {
    title: "Working together and alone",
    plain: "The table shows how long the detector and the model take while both are running. The lines under it show the model with nothing else running.",
    detail: "Table: the live reports of the chart beside it. Model alone: the warm median of the newest vlm-bench report per model (data/proc/reports/vlm_bench_*.json).",
  },
  cloud: {
    title: "The model in the cloud",
    plain: "A cloud model takes the work off this machine. In return it needs the network and a key, and every call costs money.",
    detail: "The Router sends a call to the cloud only when the cloud is usable and the run's call and cost caps allow it. There is no cloud key in this project (D-052), so nothing was measured. Code: services/vlm_service.py (Gemini backend), agents/router_agent.py (when to use it).",
  },
  machines: {
    title: "Two machines, kept apart",
    plain: "The system was first measured on a Windows laptop, where the detector and the model share one processor. On the Mac the model runs on the graphics chip instead.",
    detail: "The Windows 11 laptop is CPU only. Mac numbers never replace Windows numbers; they are compared side by side in docs/DECISIONS.md and docs/EVALUATION.md.",
  },
} satisfies Record<string, Explain>;

// ------------------------------------------------------------------ 10 Follow one event
export const FOLLOW = {
  event: {
    title: "One event, step by step",
    plain: "Choose an event and step through it. Each step lights up the agent that had it and the line it arrived on, with the time since the step before.",
    detail: "Any event with a stored trace can be picked. The first one shown is the earliest zone entry among the longest traces. Times are perf_counter between hops (trace_hops.ms_since_prev).",
  },
} satisfies Record<string, Explain>;

export function keyOverlap(file: string): Explain {
  return {
    title: "Overlaps the answer key",
    plain: "The hand-made list of what really happened has an event like this one at about the same time. This is an overlap, not a score.",
    detail: `${file}: same type, camera and zone, overlapping time. This is not the scoring rule, which is temporal IoU and is on the Evaluation page.`,
  };
}

export function notInKey(file: string): Explain {
  return {
    title: "Not in the answer key",
    plain: "The hand-made list of what happened has no event like this one at this time. That does not make it a mistake.",
    detail: `No event of the same type, camera and zone overlaps it in ${file}.`,
  };
}

export function hopSource(channel: HowChannel | undefined, agentFile: string | undefined): Explain {
  return {
    title: "Where this step comes from",
    plain: "This step is read from this run's database: the stored message, and the time since the step before.",
    detail: <>
      {channel && <p>Channel {channel.name}: capacity {channel.capacity}, {channel.policy.replace(/_/g, " ")}.</p>}
      <p>Times: perf_counter between hops (trace_hops.ms_since_prev). Messages: events, message_json, track_observations and the routing log of
        this run. Files: infrastructure/orchestrator.py (Tracer){agentFile ? `, ${agentFile}` : ""}.</p>
    </>,
  };
}
