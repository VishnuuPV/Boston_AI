// Light and dark themes (D-069). Light opens first (it reads best on a projector); the choice is kept in localStorage.
// index.html sets data-theme before first paint; this hook keeps it in step and lets canvas code read the tokens.
import { useEffect, useState } from "react";

type Theme = "light" | "dark";

export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"));
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  return [theme, (t) => { localStorage.setItem("vs.theme", t); setTheme(t); }];
}

/** Resolved token values for <canvas> drawing; re-read whenever data-theme changes. */
export function useThemeColors<K extends string>(names: readonly K[]): Record<K, string> {
  const read = () => {
    const cs = getComputedStyle(document.documentElement);
    return Object.fromEntries(names.map((n) => [n, cs.getPropertyValue(`--${n}`).trim()])) as Record<K, string>;
  };
  const [colors, setColors] = useState(read);
  useEffect(() => {
    const mo = new MutationObserver(() => setColors(read()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    return () => mo.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [names.join(",")]);
  return colors;
}

/** The on-video palette (app.css --video-*): the same in both themes, since it is drawn over camera frames. */
export const VIDEO_TOKENS = ["video-person", "video-stack", "video-pallet", "video-forklift", "video-robot", "video-other", "video-follow", "video-scrim"] as const;
type VideoToken = (typeof VIDEO_TOKENS)[number];

// One on-video colour per detector class (D-065 vocabulary); any other label (older COCO runs) uses "other".
const CLASS_TOKEN: Record<string, VideoToken> = {
  person: "video-person", "stack of boxes": "video-stack", pallet: "video-pallet", forklift: "video-forklift", "mobile robot": "video-robot",
};
export const classToken = (label: string): VideoToken => CLASS_TOKEN[label] ?? "video-other";
