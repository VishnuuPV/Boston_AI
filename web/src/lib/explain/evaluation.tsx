// Evaluation: what was measured, and how to read it.
import type { Explain } from "../../components/Info";

export const EVALUATION = {
  page: {
    title: "Where these figures come from",
    plain: "Every figure is read from a report file written by a test on this computer. Nothing is typed in. If a report does not hold a figure, the page says \"not measured\".",
    detail: "Files: data/proc/reports. Results are counts, never percentages: one short scene with a handful of labelled events is too small for a rate to mean anything.",
  },
  compete: {
    title: "Detector against model",
    plain: "The object detector and the AI model run on the same computer, so each slows the other down. A dropped frame is one the detector had no time to look at.",
    detail: "Real video at 1x with YOLO and the slow loop running together, newest reading per configuration. Two uncontrolled sets of readings on this Mac disagree about which device drops fewer frames, and the first run after each model switch included a cold model load. The owner's controlled runs decide it; until then the config default (CPU) is unchanged.",
  },
  triage: {
    title: "Urgent events first",
    plain: "The Router cannot send everything to the model, so it ranks events: something entering or leaving a zone first, then an object standing still, then things appearing and disappearing.",
    detail: "Zone entries and exits are P1, stationary objects P3, appearances and disappearances P5. The bars show, per priority, how many events were sent and how many got an answer.",
  },
  key: {
    title: "The answer key",
    plain: "A person watched the scene and wrote down what happened. The system's events are compared with that list.",
    detail: "Stepped mode against data/annotations/wh026.json. Zone entries are labelled exhaustively, so precision is stated for that type only; for the other types only how many labelled observations were found.",
  },
  defects: {
    title: "Defects found by measuring",
    plain: "Mistakes in our own code that only showed up when the system was run and measured. Each now has a test, so it cannot come back unnoticed.",
    detail: "None of these failed a unit test before it was measured. Each was fixed only after a test showed it.",
  },
  live: {
    title: "Everything running together",
    plain: "The real demo condition: video at normal speed, with the detector and the AI model both working.",
    detail: "On Apple Silicon the MPS detector and the Ollama model share the GPU; on the CPU they do not. Where a configuration ran more than once, the charts show the newest report and the table lists all. A stub slow loop makes no model call, so its model figures are not measured.",
  },
  latency: {
    title: "How long the model takes to answer",
    plain: "Each dot is one real answer. The box holds the middle half of them and the line in it is the middle value.",
    detail: "Answered calls during live runs, from the routing log. Label: model, detector device, report.",
  },
  bench: {
    title: "The model on its own",
    plain: "The same model asked one question at a time with the detector switched off, so nothing in this system competes with it.",
    detail: "Sequential calls with no perception running. Repeated runs of one model differ (D-055); the cause is not measured, so no speed ranking is claimed. \"Structured\" is a reply the parser could read as separate claims; RSS is the memory Ollama used at its peak.",
  },
  perType: {
    title: "Found and labelled",
    plain: "Found is how many labelled events the system also reported. For most types the list is not complete, so a reported event that is not on it may still be real. Only the zone entry list is complete, so only there does an extra report count as a mistake.",
    detail: "Recall only on the partially labelled types; precision only on zone_entry, the exhaustive key. A prediction the key does not cover is \"not in the answer key\", not a false positive.",
  },
  handoff: {
    title: "Cross-camera hand-off",
    plain: "The strictest test: the system must report the same movement on every camera that saw it. If one camera misses it, the whole incident counts as not found.",
    detail: "An incident counts only if every camera's event in it matches the labelled event (tIoU pass). The breakdown shows which camera passed or failed (D-050). A failure is reported as it is; no threshold is moved to recover it.",
  },
} satisfies Record<string, Explain>;

export function detectorAlone(cameras: number, fps: number | null, batches: number | null): Explain {
  return {
    title: "The detector on its own",
    plain: "How long the object detector needs for one picture from every camera, with nothing else running. Lower is faster.",
    detail: `Stepped mode: every frame is processed, so nothing is dropped.${batches && cameras ? ` The newest report timed ${batches} batches, each with one picture from each of ${cameras} cameras.` : ""}${fps && cameras ? ` ${cameras} cameras at ${fps} frames per second means real time needs ${cameras * fps} images per second.` : ""} The bar is p50 and the whisker reaches p99.`,
  };
}
