// Pipeline: the six agents, their work over time, the routing log and one event's timings.
import type { Explain } from "../../components/Info";

export const PIPELINE = {
  page: {
    title: "Six agents in two loops",
    plain: "Each agent does one small job and passes a message on. The fast loop keeps up with the cameras. The slow loop works through whatever the Router sends it, in its own time.",
    detail: "Perception and Trigger are the fast loop; Router, Reasoner, Verifier and Memory are the slow loop. The figures are the last status each agent stored for this run (agent_status).",
  },
  steppedTiming: {
    title: "Why there is no detector time here",
    plain: "In a stepped replay the detector does not run again: its recorded output is read back. So any time measured here would not be the detector's.",
    detail: "Perception re-plays a recorded run, so its timing is replay overhead. Detector timings are on the Evaluation page, under Speed, from the measured reports.",
  },
  router: {
    title: "One event, several decisions",
    plain: "The Router can change its mind. An event sent to a busy model waits in a queue, and may later be skipped or give way to something more urgent.",
    detail: "A send that waits in a full queue can later be skipped (reasoner_saturated) or evicted for a higher-priority event. Both are stored as decisions of their own.",
  },
  hops: {
    title: "One event, hop by hop",
    plain: "How long one event took to pass from agent to agent. The longest hop shows where the event spent its time.",
    detail: "perf_counter time since the previous hop (trace_hops), on a log scale. The Reasoner's hop includes the wait in its queue, not only the model call.",
  },
} satisfies Record<string, Explain>;

export function work(samples: number, stepped: boolean): Explain {
  return {
    title: "Work over time",
    plain: stepped
      ? "The fast loop finishes the whole scene within seconds. The rest of the curve is the slow loop working through its queue."
      : "How much each agent had done by each moment while the scene played at normal speed.",
    detail: `From agent_status_log (${samples} samples). The scale is logarithmic: Trigger handles one SceneState per camera per frame, the Reasoner only a handful of calls.`,
  };
}
