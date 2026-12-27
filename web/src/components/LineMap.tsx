// The system drawn as a transit map: Perception and Trigger on the fast line, the Router as the interchange, then
// Reasoner, Verifier and Memory on the slow line. Drawn at the box's real width, so the lettering keeps its size; on a
// narrow screen it becomes a vertical list with the same line.
import { useRef } from "react";
import { Link } from "react-router";
import { useWidth } from "../charts/charts";
import { AGENTS, type AgentId } from "../lib/agents";
import { useDrawOn } from "../lib/motion";

const PAD = 140, TAG = 86, MIN = 860;

export default function LineMap({ on = [], reached, notes = {}, numbers, href, label }: {
  on?: string[];                                  // stations drawn as "you are here"
  reached?: string[];                             // when given, stations outside it are faded
  notes?: Partial<Record<AgentId, string>>;       // the line under a station's name (counts come from the run)
  numbers?: Partial<Record<AgentId, number>>;     // section numbers before the names; also draws the map smaller
  href?: (a: AgentId) => string | undefined;
  label: string;
}) {
  const [box, W] = useWidth();
  const ref = useRef<SVGSVGElement>(null);
  const wide = W >= MIN;
  useDrawOn(ref, wide);
  const cls = (a: (typeof AGENTS)[number]) =>
    [a.loop, a.id === "router" ? "router" : "", on.includes(a.id) ? "on" : "", reached && !reached.includes(a.id) ? "off" : ""].filter(Boolean).join(" ");

  const name = (a: (typeof AGENTS)[number]) => (numbers?.[a.id] ? `${numbers[a.id]}  ${a.label}` : a.label);

  if (!wide) {
    return (
      <div ref={box}>
        <ol className="lm-list" aria-label={label}>
          {AGENTS.map((a) => {
            const to = href?.(a.id);
            return <li key={a.id} className={cls(a)} aria-current={on.includes(a.id) ? "step" : undefined}>
              {to ? <Link to={to} viewTransition><b>{name(a)}</b></Link> : <b>{name(a)}</b>}
              <span className="c">{a.loop === "fast" ? "Fast loop" : "Slow loop"}{notes[a.id] ? `, ${notes[a.id]}` : ""}</span></li>;
          })}
        </ol>
      </div>
    );
  }
  const Y1 = 22, step = (W - 2 * PAD) / 5, dy = Math.min(numbers ? 46 : 76, step - 56), y2 = Y1 + dy;
  const x = (i: number) => PAD + i * step, y = (i: number) => (i < 3 ? Y1 : y2);
  const bend = x(2) + 30;
  const tag = (text: string, loop: "fast" | "slow", tx: number, ty: number) => (
    <g className="lm-tag"><rect className={loop} x={tx} y={ty - 14} width={TAG} height={28} /><text x={tx + TAG / 2} y={ty + 5} textAnchor="middle">{text}</text></g>);
  return (
    <div ref={box}>
      <svg ref={ref} className="linemap" viewBox={`0 0 ${W} ${y2 + (numbers ? 46 : 66)}`} role={href ? "group" : "img"} aria-label={label}>
        <path className="lm-line slow" d={`M${x(2)},${Y1} H${bend} L${bend + dy},${y2} H${W - TAG}`} />
        <path className="lm-line fast" d={`M${TAG},${Y1} H${x(2)}`} />
        {tag("Fast loop", "fast", 0, Y1)}
        {tag("Slow loop", "slow", W - TAG, y2)}
        {AGENTS.map((a, i) => {
          const to = href?.(a.id);
          const body = <>
            <rect x={x(i) - step / 2 + 6} y={y(i) - 20} width={step - 12} height={numbers ? 64 : 84} fill="transparent" />
            <circle cx={x(i)} cy={y(i)} r={a.id === "router" ? 15 : 11} />
            <text className="n" x={x(i)} y={y(i) + 38} textAnchor="middle">{name(a)}</text>
            {notes[a.id] && <text className="c" x={x(i)} y={y(i) + 58} textAnchor="middle">{notes[a.id]}</text>}
          </>;
          const c = `lm-station ${cls(a)}`;
          return to ? <Link key={a.id} to={to} className={c} viewTransition aria-current={on.includes(a.id) ? "step" : undefined}>{body}</Link>
                    : <g key={a.id} className={c}>{body}</g>;
        })}
      </svg>
    </div>
  );
}
