// Explanations used on more than one page: identity, terms and the status strip.
import type { Explain } from "../../components/Info";

export const UI = {
  tentative: {
    title: "Tentative identity",
    plain: "The system thinks this is probably the same person or object, but it never claims to know. Views are linked by where and when, not by what someone looks like.",
    detail: "Links use the kind of object, timing and distance on the ground plane. There is no appearance re-identification anywhere in the system, so cross-camera identity is never confirmed.",
  },
  gid: {
    title: "G numbers",
    plain: "A G number marks tracks on different cameras that are probably one person, because they were at the same place on the floor at the same time. It can be wrong: one number can cover two people, and one person can get several.",
    detail: "Each camera's foot points are projected onto the floor plane; views at the same place at the same instant are joined into one track (services/ground_tracker.py, decision D-066). Joined by position and timing, never by appearance.",
  },
  priority: {
    title: "Priorities P1, P3 and P5",
    plain: "How urgent an event is. The most urgent ones get the model's time first.",
    detail: "P1 is a zone entry or exit, P3 a stationary object, P5 an appearance or disappearance. The Router's queue serves the lowest number first (decision D-040).",
  },
  percentiles: {
    title: "p50 and p99",
    plain: "p50 is the middle value: half the measurements were faster. p99 is close to the worst case: 99 of 100 were faster.",
  },
  tiou: {
    title: "tIoU: overlap in time",
    plain: "How well a predicted event lines up in time with the labelled one. 1 is a perfect match, 0 means no overlap.",
    detail: "Temporal intersection over union: the time both share, divided by the time either covers.",
  },
  sceneState: {
    title: "SceneState",
    plain: "Everything one camera saw at one instant: each tracked object, its box and its id. The rules read this, never the picture itself.",
    detail: "models/messages.py SceneState. Later agents read these messages, never the video itself, apart from the few frames the Reasoner shows to the model.",
  },
  condition: {
    title: "Controlled or uncontrolled",
    plain: "Whether the computer was doing anything else during the measurement. Uncontrolled timings can be slower than the system really is.",
    detail: "A controlled run is started by the owner from a standalone terminal, on mains power, with no browser or development tools open. Any other run is uncontrolled and says so (docs/TESTING.md, section 4a).",
  },
  playReplay: {
    title: "Play replay or Run live",
    plain: "Play replay sends the recorded scene through the real agents again at normal speed. Run live reads the video files and asks the local model as it goes.",
    detail: "Replay: the recorded detector output and the recorded model answers, so there is no model call and no network. Live: the video files at 1x through YOLO and the local model on this machine; it needs Ollama and writes a new live report, which changes the Evaluation page.",
  },
} satisfies Record<string, Explain>;
