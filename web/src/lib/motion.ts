// GSAP motion. Two rules: a measured number is never animated (no count-up), and content is visible by default, so an
// animation that does not run hides nothing. Everything here is off under prefers-reduced-motion.
// Page changes, pop-ups and side panels move in CSS (styles/app.css); this file holds the motion that needs a sequence.
import { useLayoutEffect, type RefObject } from "react";
import gsap from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";

gsap.registerPlugin(DrawSVGPlugin);
gsap.ticker.lagSmoothing(0); // follow the clock: after a stall an animation jumps to where it should be, it does not crawl

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The line map draws itself once, in the order an event travels: fast line, interchange, slow line. */
export function useDrawOn(ref: RefObject<SVGSVGElement | null>, ready: boolean) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !ready || reducedMotion()) return;
    const ctx = gsap.context(() => {
      const st = gsap.utils.toArray<SVGElement>(".lm-station circle");
      gsap.timeline({ defaults: { ease: "none" } })
        .from(".lm-line.fast", { drawSVG: "0%", duration: 0.3 })
        .from(".lm-line.slow", { drawSVG: "0%", duration: 0.45 })
        .from(st, { scale: 0.4, transformOrigin: "50% 50%", duration: 0.22, stagger: 0.12, ease: "power3.out" }, 0.05);
    }, el);
    return () => ctx.revert();
  }, [ref, ready]);
}

/** The tour's outline glides from one element to the next, so the eye follows it. The first placement is immediate. */
export function glide(el: HTMLElement | null, to: { left: number; top: number; width: number; height: number }) {
  if (!el) return;
  const placed = el.style.width !== "";
  gsap.to(el, { ...to, duration: placed && !reducedMotion() ? 0.45 : 0, ease: "power3.out", overwrite: true });
}
