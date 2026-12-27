// One small icon set in one stroke, drawn here so no icon font or package is needed.
const PATHS = {
  check: "M4 12.5 9.5 18 20 7", cross: "M6 6 18 18M18 6 6 18", question: "M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.2-1.5 2.3M12 18.5v.1",
  play: "M8 5 19 12 8 19Z", pause: "M8 5V19M16 5V19", start: "M6 5V19M19 5 9 12 19 19Z", left: "M19 12H5M11 6 5 12 11 18", right: "M5 12H19M13 6 19 12 13 18",
} as const;
type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  const solid = name === "play" || name === "start";
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" style={solid ? { fill: "currentColor" } : undefined}><path d={PATHS[name]} /></svg>;
}
