import type { Num } from "./api";

export const NOT_MEASURED = "not measured";

/** A measured number, or null kept visible as null (the caller renders the "not measured" chip). */
export function fmt(v: Num | undefined, digits = 0): string | null {
  if (v === null || v === undefined || Number.isNaN(v)) return null;
  return v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export const cam = (id: string) => id.replace("Camera_", "cam ");
export const typeName = (t: string) => t.replace("object_", "").replace(/_/g, " ");
/** First letter upper-case, for text that opens a title or heading ("zone entry" -> "Zone entry"). */
export const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const frameUrl = (camera: string, frame: number) => `/frames/${camera}/${String(frame).padStart(3, "0")}.jpg`;
export const stamp = (file: string) => file.replace(/\.json$/, "").split("_").slice(-1)[0];

export function outcome(e: { verdict: string | null; route: string | null }): string {
  if (e.verdict) return e.verdict;
  return e.route === "local" || e.route === "cloud" ? "sent, no verdict" : "not sent to a model";
}

export const VERDICT_COLOR: Record<string, string> = {
  supported: "var(--verified)", unsupported: "var(--alert)", uncertain: "var(--tentative)",
  "sent, no verdict": "var(--series-4)", "not sent to a model": "var(--line-strong)",
};
export const DEVICE_COLOR: Record<string, string> = { cpu: "var(--series-1)", mps: "var(--series-4)" };

/** Plain words for routing reasons and outcomes (stored as codes such as low_track_quality). */
const REASON_WORDS: Record<string, string> = {
  sent_local: "sent to the local model", sent_cloud: "sent to the cloud model",
  low_track_quality: "skipped: track too uncertain", coalesced: "skipped: same track just asked about",
  stale: "skipped: too old to matter", no_backend: "skipped: no model available", no_decision: "no decision stored",
  answered: "answered", reasoner_saturated: "refused: the model's queue was full",
  evicted_lowest_priority: "pushed out by a more urgent request", failed: "the call failed", no_answer_stored: "no answer stored",
  reasoning_unavailable: "the model was unavailable",
};
export const reasonText = (k: string) => REASON_WORDS[k] ?? k.replace(/_/g, " ");
