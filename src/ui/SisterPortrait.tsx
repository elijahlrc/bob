import { useEffect, useRef, useState } from 'preact/hooks';
import { sisterPainting } from './leaf/sisterArt';

/**
 * The Facet Sister's portrait on her screen (docs/FACET-SISTER.md): she stands still, the halo lit; each time a gem is sold
 * (`hues` grows) she breaks it out of her face, and the hole stays for the meeting.
 */

/** Seconds of one sway, and of a break. */
const SWAY = 4;
const BREAK = 2.8;
/** Steps of the loop and of the break: each frame is painted once. The break has many, so the snap lands in one. */
const SWAY_STEPS = 16;
const BREAK_STEPS = 56;

export function SisterPortrait({ hues }: { hues: number[] }) {
  const [now, setNow] = useState(0);
  const breakAt = useRef<number | null>(null);
  const seen = useRef(hues.length);
  // A sale starts the break in the very render that brings it, so its hole is never shown before the snap.
  if (hues.length !== seen.current) {
    if (hues.length > seen.current) breakAt.current = performance.now();
    seen.current = hues.length;
  }
  useEffect(() => {
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let id = 0;
    let last = 0;
    const tick = (t: number) => {
      // About twelve pictures a second while she is still, twenty during a break.
      const breaking = breakAt.current !== null && t - breakAt.current < BREAK * 1000;
      if (t - last > (breaking ? 45 : 80)) {
        last = t;
        setNow(still && !breaking ? 0 : t);
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  const sway = ((now / 1000) % SWAY) / SWAY;
  const since =
    breakAt.current === null ? Infinity : (Math.max(now, breakAt.current) - breakAt.current) / 1000;
  // From the first frame of a break it is the break (its first step, never the still with the hole).
  const src = sisterPainting(
    (Math.round(sway * SWAY_STEPS) % SWAY_STEPS) / SWAY_STEPS,
    hues,
    since < BREAK ? Math.max(1, Math.round((since / BREAK) * BREAK_STEPS)) / BREAK_STEPS : 0,
  );
  return <img class="knuckle-portrait" src={src} alt="" aria-hidden="true" />;
}
