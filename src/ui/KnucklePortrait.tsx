import { useEffect, useRef, useState } from 'preact/hooks';
import { knucklePainting } from './leaf/knuckleArt';

/**
 * The Knucklebone Man's portrait on his screen (docs/LOOT.md): he sways where he stands, his eye flickering, and throws his
 * bones each time `tosses` goes up (a craft made).
 */

/** Seconds of one sway, and of a throw. */
const SWAY = 2.4;
const TOSS = 1.3;
/** Steps of the loop and of the throw: each frame is painted once. */
const SWAY_STEPS = 16;
const TOSS_STEPS = 14;

export function KnucklePortrait({ tosses }: { tosses: number }) {
  const [now, setNow] = useState(0);
  const tossAt = useRef<number | null>(null);
  const seen = useRef(tosses);
  useEffect(() => {
    if (tosses !== seen.current) {
      seen.current = tosses;
      tossAt.current = performance.now();
    }
  }, [tosses]);
  useEffect(() => {
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let id = 0;
    let last = 0;
    const tick = (t: number) => {
      // About twelve pictures a second: the frames are few, and a re-render costs a screen of buttons.
      if (t - last > 80) {
        last = t;
        setNow(still && tossAt.current === null ? 0 : t);
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  const sway = ((now / 1000) % SWAY) / SWAY;
  const since = tossAt.current === null ? Infinity : (now - tossAt.current) / 1000;
  const toss = since < TOSS ? Math.max(0, since / TOSS) : 0;
  const src = knucklePainting(
    (Math.round(sway * SWAY_STEPS) % SWAY_STEPS) / SWAY_STEPS,
    toss > 0 ? Math.max(1, Math.round(toss * TOSS_STEPS)) / TOSS_STEPS : 0,
  );
  return <img class="knuckle-portrait" src={src} alt="" aria-hidden="true" />;
}
