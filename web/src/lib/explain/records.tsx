// Incidents, one incident, one event, and Query.
import type { Run } from "../api";
import type { Explain } from "../../components/Info";

export const INCIDENTS = {
  page: {
    title: "Cross-camera incidents",
    plain: "When someone leaves one camera's view and someone turns up on another, the system asks: could it be the same one, given the time and the distance? If so, it links the two and calls it an incident. The link is always a best guess.",
    detail: "An incident joins a departure on one camera to an arrival on another by timing and ground position. The link is tentative: there is no appearance re-identification, so it never claims it is the same person or object.",
  },
  events: {
    title: "Every event on one chart",
    plain: "One row per camera, time running left to right. The shape says what happened; the colour says what became of it. Click a mark to open that event.",
    detail: "Each event is coloured by what happened to it: the Verifier's verdict, sent but no verdict, or never sent to a model (the Router's reason is on the event's page).",
  },
  timeline: {
    title: "How to read the timeline",
    plain: "Each picture is one camera noticing something. The dashed line between them is the guess: how long passed, how far apart the two places are, and how fast someone would have had to move.",
    detail: <>
      <p>The dashed join is the tentative hand-off, made on timing and ground position only. Time, distance and speed are the correlator's own figures, read from the incident's stored rationale; its full text is under View source.</p>
      <p>When several cameras saw the same departure or the same arrival, all of them are listed, in time order. G numbers are the floor-plane tracks of these events.</p>
    </>,
  },
} satisfies Record<string, Explain>;

export const EVENT = {
  travelled: {
    title: "How far this event travelled",
    plain: "The stations this event's messages passed through. A faded station was never reached.",
    detail: "Drawn from this event's stored hops (trace_hops). Memory stores every event, including the ones no model saw, so it can be reached when the Reasoner and Verifier were not.",
  },
  fired: {
    title: "What fired the event",
    plain: "Events come from simple fixed rules, not from the AI model. This is the rule that noticed something, and the reason it recorded at the time.",
    detail: "The rule, its confidence and its reason are the stored trigger of this event (events table). The route is the Router's last decision for it.",
  },
  frames: {
    title: "Keyframes",
    plain: "The video frames stored as evidence for this event: the moments the rule was looking at.",
  },
  answer: {
    title: "The model's answer",
    plain: "What the AI model wrote about the frames it was shown. Nothing is edited or summarised here, and it can be wrong: that is why the Verifier checks it.",
    detail: <>
      <p>The description is the one stored with the answer; the full text, exactly as the model returned it, is under View source. "Model says" is the model's own statement of how sure it is.</p>
      <p>A replayed wait is the time stored with a recorded answer that was played back. No model was called, so it is not a measurement of a model in this run.</p>
    </>,
  },
  verifier: {
    title: "How a claim is checked",
    plain: "The answer is split into claims, and each is compared with what the cameras actually tracked. A claim about something the detector cannot recognise is left uncertain, not called wrong.",
    detail: "The Verifier checks each claim against the recorded tracks. A class the detector does not have is \"uncertain\", never \"unsupported\": the absence of a track is not evidence.",
  },
  router: {
    title: "Router decisions",
    plain: "The Router decides whether an event is worth the model's time. It can decide more than once about the same event.",
    detail: "An event can get several decisions: a send that waits in a full queue may later be skipped or evicted.",
  },
  hops: {
    title: "Time between agents",
    plain: "How long the event took to get from each agent to the next. The wait for the AI model includes standing in its queue.",
    detail: "perf_counter time between hops, in ms since the previous hop, on a log scale. The Reasoner hop includes the wait in its queue, not only the model call.",
  },
} satisfies Record<string, Explain>;

export const QUERY = {
  phrase: {
    title: "Rewording with the cloud model",
    plain: "Lets a cloud model reword the answer. It works from the same stored rows, and needs the internet. Off, the answer is built without any model.",
    detail: "The cloud model rewords the answer from the same rows. The answer says which model phrased it, or why the rewording was not used.",
  },
} satisfies Record<string, Explain>;

export function query(run: Run): Explain {
  return {
    title: "Where the answers come from",
    plain: "Ask in plain words. The answer is looked up in the events this run stored, not made up by a chatbot. If nothing matches, it says so.",
    detail: <>
      <p>Answers are built from the stored events of run <span className="mono">{run.run_id}</span>: the question is parsed, turned into SQL, and the rows are listed with their evidence frames.</p>
      <p>If no row matches, it says so and no model is called.</p>
    </>,
  };
}
