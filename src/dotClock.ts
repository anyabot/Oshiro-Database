// The game's sprite timing: motions are [length in ticks, [[tick, frame], ...]] at 60 ticks a second. One clock for
// every sprite on the page, so they move in step; reduced motion holds the first frame.
import { useEffect, useState } from "react";
import type { Motion } from "./weapons";

const TICK_MS = 1000 / 60;

const now = () => Math.floor(performance.now() / TICK_MS);

/** A frame strip entry: [x, y, w, h, anchor x, anchor y]. */
export type Rect = [x: number, y: number, w: number, h: number, ax: number, ay: number];

/** The frame a motion shows at a tick, and the tick it next changes at. */
export function frameAt([length, keys]: Motion, tick: number): { frame: number; next: number } {
  if (length <= 0 || keys.length < 2) return { frame: keys[0]?.[1] ?? 0, next: Infinity };
  const t = tick % length;
  let frame = keys[0][1];
  let next = length;
  for (const [k, f] of keys) {
    if (k <= t) frame = f;
    else { next = k; break; }
  }
  return { frame, next: tick - t + next };
}

export const reducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** The current tick, updated only when one of these motions changes frame. */
export function useTick(motions: (Motion | undefined)[]): number {
  const [tick, setTick] = useState(now);
  const key = JSON.stringify(motions);
  useEffect(() => {
    if (reducedMotion()) return;
    let timer = 0;
    const schedule = () => {
      const t = now();
      setTick(t);
      const next = Math.min(...motions.map((m) => (m ? frameAt(m, t).next : Infinity)));
      if (Number.isFinite(next)) timer = window.setTimeout(schedule, Math.max(1, (next - t) * TICK_MS - (performance.now() % TICK_MS)));
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return reducedMotion() ? 0 : tick;
}
