// SYSTEM DESIGN: how it works, in ten sections. Every section is driven by the selected recorded run, not by mock data:
// one plain sentence, one interactive figure, the stored row or message behind it, and the file that does it.
// The line map is the way around: a section about one agent is a station; the rest are in the list under it.
import { Link, useParams } from "react-router";
import { useApi, type How } from "../lib/api";
import type { AgentId, Loop } from "../lib/agents";
import type { Explain } from "../components/Info";
import { useRun } from "../lib/run";
import { Icon } from "../components/Icon";
import LineMap from "../components/LineMap";
import { Empty, ErrorPanel, Hero, Loading } from "../components/ui";
import Why from "../how/Why";
import Loops from "../how/Loops";
import Triage from "../how/Triage";
import Follow from "../how/Follow";
import Perception from "../how/Perception";
import Trigger from "../how/Trigger";
import Reason from "../how/Reason";
import Memory from "../how/Memory";
import Across from "../how/Across";
import Edge from "../how/Edge";

interface Section extends Omit<Explain, "detail"> { n: number; slug: string; short: string; line: string; loop?: Loop; stations?: AgentId[]; plain: string; detail?: string }

const SECTIONS: Section[] = [
  { n: 1, slug: "why", short: "Why this design", title: "Why this design", line: "Cameras make pictures far faster than an AI model can read them.",
    plain: "Sending every frame to the model means its answers fall further behind every second. So the system has to choose what the model looks at.",
    detail: "Try your own numbers below: the results are calculated, the defaults are measured." },
  { n: 2, slug: "loops", short: "The two loops", title: "The two loops", line: "A fast loop watches all the cameras; a slow loop thinks about the few things that matter.",
    plain: "The fast loop works through the camera frames and applies cheap rules. The slow loop asks a model about the few events the Router picks.",
    detail: "They talk through bounded queues, so the slow side can never stall the cameras. The figure is the recorded bus log of this run, replayed." },
  { n: 3, slug: "perception", short: "Perception", title: "Perception", loop: "fast", stations: ["perception"], line: "Finds the objects in each frame it reads and follows them from one frame to the next.",
    plain: "A detector draws a box around each object and says how sure it is. A tracker joins the boxes across frames, so an object usually keeps one id while it is in view.",
    detail: "What comes out is a SceneState: every track on one camera at one instant." },
  { n: 4, slug: "trigger", short: "Trigger", title: "Trigger", loop: "fast", stations: ["trigger"], line: "Four simple rules notice when something changes. No AI model is involved.",
    plain: "The rules watch the tracks of each camera and raise an event when something appears, disappears, enters a zone or stays still.",
    detail: "Each rule fires an EventCandidate message; the Router decides what happens to it." },
  { n: 5, slug: "triage", short: "Router", title: "Triage by the Router", loop: "slow", stations: ["router"], line: "Decides which events are worth the model's time, and writes down why.",
    plain: "Events arrive faster than the model can answer. The Router picks the ones that earn a call and records a reason for every one it skips.",
    detail: "Every candidate is stored and scored either way, sent or not." },
  { n: 6, slug: "reason", short: "Reasoner", title: "Reasoner and Verifier", loop: "slow", stations: ["reasoner", "verifier"], line: "One agent asks the model what happened; another checks the answer.",
    plain: "The Reasoner shows a few frames to a vision-language model and keeps its reply word for word. The Verifier compares each claim in the reply with the recorded tracks.",
    detail: "The Verifier asks no model: a claim is supported, unsupported or uncertain by comparison with stored rows." },
  { n: 7, slug: "memory", short: "Memory", title: "Memory and Query", loop: "slow", stations: ["memory"], line: "Events and decisions are stored, and questions are answered only from what is stored.",
    plain: "Memory writes what the other agents report to one database. The Query page turns a question into a search of that database and answers from the rows it finds.",
    detail: "The question becomes filters and SQL over one SQLite file. When no row matches, the answer says so." },
  { n: 8, slug: "across", short: "Across cameras", title: "Across cameras", line: "Links what one camera lost to what another camera found.",
    plain: "Each camera tracks on its own, so one person gets a new id in every view. The system links a departure on one camera to an arrival on another when the walk between them is plausible.",
    detail: "The link always stays tentative: it uses the kind of object, time and distance, never appearance." },
  { n: 9, slug: "edge", short: "Edge and cloud", title: "Edge and cloud", line: "The model can run beside the cameras or in the cloud; here is what was measured.",
    plain: "Running everything on one machine keeps the video private and needs no network, but the detector and the model then compete for the same hardware.",
    detail: "These are the measured readings on this machine, and what was not measured." },
  { n: 10, slug: "follow", short: "Follow one event", title: "Follow one event", line: "One real event, from the camera frame to the checked answer.",
    plain: "Step through everything that happened to a single event: the frame, the rule that fired, the routing decision, the model's answer and the check.",
    detail: "Each step shows the measured time between hops and the stored message behind it." },
];
const STATIONS = Object.fromEntries(SECTIONS.flatMap((s) => (s.stations ?? []).map((a) => [a, s]))) as Record<AgentId, Section>;
const NUMBERS = Object.fromEntries(Object.entries(STATIONS).map(([a, s]) => [a, s.n])) as Record<AgentId, number>;

export default function HowScreen() {
  const { api } = useRun();
  const { section } = useParams();
  const how = useApi<How>(api("/how"));
  const cur = SECTIONS.find((c) => c.slug === section) ?? SECTIONS[0];
  const prev = SECTIONS[cur.n - 2], next = SECTIONS[cur.n];

  if (section && cur.slug !== section)
    return <Empty title="Section not found">There is no section called "{section}". <Link className="linkish" to="/how">Start at the first one</Link></Empty>;

  return (
    <>
      <Hero title={cur.title} info={cur} loop={cur.loop} aside={<span className="where">Section {cur.n} of {SECTIONS.length}</span>}>{cur.line}</Hero>
      <nav aria-label="Sections">
        <LineMap label="The six agents; each opens its section" on={cur.stations} numbers={NUMBERS} href={(a) => `/how/${STATIONS[a].slug}`} />
        <ol className="sections">
          {SECTIONS.filter((s) => !s.stations).map((s) => (
            <li key={s.slug}><Link to={`/how/${s.slug}`} viewTransition className={s === cur ? "on" : ""} aria-current={s === cur ? "page" : undefined}><b>{s.n}</b>{s.short}</Link></li>))}
        </ol>
      </nav>
      {how.error ? <ErrorPanel error={how.error} /> : !how.data ? <Loading what="Loading the recorded run" /> : <>
        {cur.slug === "why" && <Why how={how.data} />}
        {cur.slug === "loops" && <Loops how={how.data} />}
        {cur.slug === "triage" && <Triage how={how.data} />}
        {cur.slug === "perception" && <Perception how={how.data} />}
        {cur.slug === "trigger" && <Trigger />}
        {cur.slug === "reason" && <Reason how={how.data} />}
        {cur.slug === "memory" && <Memory />}
        {cur.slug === "across" && <Across />}
        {cur.slug === "edge" && <Edge />}
        {cur.slug === "follow" && <Follow how={how.data} />}
      </>}
      <nav className="headline section" aria-label="Next and previous section">
        {prev ? <Link className="btn" to={`/how/${prev.slug}`} viewTransition><Icon name="left" />{prev.n} {prev.title}</Link> : <span />}
        {next ? <Link className="btn primary" to={`/how/${next.slug}`} viewTransition>{next.n} {next.title}<Icon name="right" /></Link> : <span />}
      </nav>
    </>
  );
}
