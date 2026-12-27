// The six agents in pipeline order: the names, loops and one-line jobs every screen uses. The detector is not named
// here because it depends on the run (the status strip shows the one the run recorded).
export type AgentId = "perception" | "trigger" | "router" | "reasoner" | "verifier" | "memory";
export type Loop = "fast" | "slow";

export const AGENTS: { id: AgentId; label: string; loop: Loop; job: string }[] = [
  { id: "perception", label: "Perception", loop: "fast", job: "Finds and tracks objects in the camera frames" },
  { id: "trigger", label: "Trigger", loop: "fast", job: "Turns track changes into event candidates, by rule" },
  { id: "router", label: "Router", loop: "slow", job: "Sends an event to a model, or skips it with a reason" },
  { id: "reasoner", label: "Reasoner", loop: "slow", job: "Asks the vision-language model about a few frames" },
  { id: "verifier", label: "Verifier", loop: "slow", job: "Checks each claim against the recorded tracks" },
  { id: "memory", label: "Memory", loop: "slow", job: "Writes what the agents report to the database" },
];
const BY_ID = new Map<string, (typeof AGENTS)[number]>(AGENTS.map((a) => [a.id, a]));
export const agentLabel = (id: string) => BY_ID.get(id)?.label ?? id;
export const agentJob = (id: string) => BY_ID.get(id)?.job ?? "";
export const agentLoop = (id: string): Loop => BY_ID.get(id)?.loop ?? "slow";
