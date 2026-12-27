// The six agents and the bus channels between them, drawn from the channel table the API reads out of
// infrastructure/event_bus.CHANNELS (so the picture cannot drift from the code). Used by "The two loops" (replay of the
// recorded bus log) and "Follow one event" (hop by hop). It is the line map with its queues shown: fast line, slow
// line, and Memory as the platform every agent writes to.
import type { ReactNode } from "react";
import type { HowChannel } from "../lib/api";
import { AGENTS, agentLabel, agentLoop } from "../lib/agents";

const VB = { w: 1240, h: 296 };
const R = 20;
const ROW_Y = 104;
const MEM = { x: 40, y: 224, w: 1160, h: 66 };
export const POS: Record<string, [number, number]> = {
  perception: [110, ROW_Y], trigger: [360, ROW_Y], router: [610, ROW_Y], reasoner: [870, ROW_Y], verifier: [1130, ROW_Y],
};

export const edgeKey = (channel: string, to: string) => `${channel}→${to}`;

/** Straight segment of a channel edge: horizontal between neighbours on the row, vertical down into Memory. */
export function edgeLine(c: HowChannel, to: string): [number, number, number, number] {
  const [sx, sy] = POS[c.from];
  if (to === "memory") return [sx, sy + R, sx, MEM.y];
  return [sx + R, sy, POS[to][0] - R, sy];
}

export interface EdgeState { delivered: number; refused: number }

export function Diagram({ channels, highlight, focusEdge, edgeState, onPick, children, label }: {
  channels: HowChannel[];
  highlight?: string | null;          // agent drawn as selected
  focusEdge?: string | null;          // edgeKey drawn in ink
  edgeState?: Record<string, EdgeState>;
  onPick?: (agent: string) => void;
  children?: ReactNode;               // moving messages, drawn above the edges
  label: string;
}) {
  const edges = channels.flatMap((c) => c.to.map((to) => ({ c, to, key: edgeKey(c.name, to) })));
  const pick = (agent: string) => onPick ? {
    onClick: () => onPick(agent), role: "button", tabIndex: 0, "aria-pressed": highlight === agent,
    "aria-label": `${agentLabel(agent)}: show its job, inputs and outputs`,
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(agent); } },
  } : {};
  return (
    <div className="table-wrap">
      <svg className="diagram" viewBox={`0 0 ${VB.w} ${VB.h}`} role={onPick ? "group" : "img"} aria-label={label}>
        <g className="lm-tag"><rect className="fast" x={POS.perception[0] - 50} y={0} width={100} height={30} /><text x={POS.perception[0]} y={21} textAnchor="middle">Fast loop</text></g>
        <g className="lm-tag"><rect className="slow" x={POS.verifier[0] - 50} y={0} width={100} height={30} /><text x={POS.verifier[0]} y={21} textAnchor="middle">Slow loop</text></g>
        {edges.map(({ c, to, key }) => {
          const [x1, y1, x2, y2] = edgeLine(c, to), st = edgeState?.[key], down = to === "memory";
          return (
            <g key={key} className={`dg-edge ${down ? "down" : agentLoop(c.from)} ${focusEdge === key ? "focus" : ""}`}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} />
              {st && <text className="dg-count" x={down ? x1 + 12 : (x1 + x2) / 2} y={down ? (y1 + y2) / 2 + 6 : y1 - 18} textAnchor={down ? "start" : "middle"}>
                {st.delivered.toLocaleString("en-US")}{st.refused ? <tspan className="dg-refused">, {st.refused.toLocaleString("en-US")} refused</tspan> : null}</text>}
            </g>
          );
        })}
        {AGENTS.filter((a) => a.id !== "memory").map((a) => {
          const [x, y] = POS[a.id];
          return (
            <g key={a.id} className={`dg-node ${a.loop} ${a.id === "router" ? "router" : ""} ${highlight === a.id ? "sel" : ""}`} {...pick(a.id)}>
              <rect x={x - 80} y={y - 62} width={160} height={88} fill="transparent" />
              <circle cx={x} cy={y} r={R} />
              <text className="dg-name" x={x} y={y - 36} textAnchor="middle">{a.label}</text>
            </g>
          );
        })}
        <g className={`dg-node mem ${highlight === "memory" ? "sel" : ""}`} {...pick("memory")}>
          <rect x={MEM.x} y={MEM.y} width={MEM.w} height={MEM.h} />
          <text className="dg-name" x={MEM.x + 24} y={MEM.y + 41}>Memory</text>
          <text className="dg-job" x={MEM.x + 130} y={MEM.y + 40}>stores what the agents report; the pages about this run read those rows</text>
        </g>
        {children}
      </svg>
    </div>
  );
}
