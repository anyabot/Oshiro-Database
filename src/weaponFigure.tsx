// A weapon the way the game's equipment screen shows it: the weapon's standing animation held by the grey stand-in
// figure of its weapon type, anchor on anchor, the weapon in front of the figure or behind it as its motion set
// says, both played on the game's own timing (60 ticks a second). Weapon types without a stand-in show the weapon
// alone; without a sprite, the weapon-type icon. Reduced motion shows the first frame.
import { useEffect, useState, type CSSProperties } from "react";
import { useWeaponDots, weaponDotUrl, weaponIconUrl, type Motion } from "./weapons";

const BASE = import.meta.env.BASE_URL;
const TICK_MS = 1000 / 60;

/** One clock for every figure on the page, so they move in step. */
const now = () => Math.floor(performance.now() / TICK_MS);

type Rect = [x: number, y: number, w: number, h: number, ax: number, ay: number];

/** The frame a motion shows at a tick, and the tick it next changes at. */
function frameAt([length, keys]: Motion, tick: number): { frame: number; next: number } {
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

const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** The current tick, updated only when one of these motions changes frame. */
function useTick(motions: (Motion | undefined)[]): number {
  const [tick, setTick] = useState(now);
  const key = JSON.stringify(motions);
  useEffect(() => {
    if (reduced()) return;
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
  return reduced() ? 0 : tick;
}

export function WeaponFigure({ id, dot, type, size = 64, className }: {
  id: number; dot?: number; type: number; size?: number; className?: string;
}) {
  const { data } = useWeaponDots();
  const cls = className ? `oshiro-wfig ${className}` : "oshiro-wfig";
  const box = { width: size, height: size };
  const frames = dot != null ? data?.anim[String(dot)] : undefined;
  const unit = data?.view[String(type)];
  const figFrames = unit != null ? data?.holder[String(unit)] : undefined;
  const motion = data ? data.motions[String(data.motion[String(id)] ?? 101)] : undefined;
  const tick = useTick([frames && frames.length > 1 ? motion : undefined, figFrames && figFrames.length > 1 ? data?.figure ?? undefined : undefined]);

  if (dot == null) return <span className={cls} style={box}><img src={weaponIconUrl(type)} alt="" /></span>;
  if (!data) return <span className={cls} style={box} />;
  if (!frames) return <span className={cls} style={box}><img className="weapon-dot" src={weaponDotUrl(dot)} alt="" /></span>;

  // The box is the union of every frame of both layers around the shared anchor (0, 0), so nothing jumps while
  // the animation plays; scaled to fit `size`, in whole pixels where it can.
  const all = [...frames, ...(figFrames ?? [])];
  const x0 = Math.min(...all.map((r) => -r[4])), y0 = Math.min(...all.map((r) => -r[5]));
  const x1 = Math.max(...all.map((r) => r[2] - r[4])), y1 = Math.max(...all.map((r) => r[3] - r[5]));
  const fit = Math.min(size / (x1 - x0), size / (y1 - y0));
  const scale = fit >= 1 ? Math.floor(fit) : fit;
  const left = (size - (x1 - x0) * scale) / 2 - x0 * scale;
  const top = (size - (y1 - y0) * scale) / 2 - y0 * scale;

  const layer = (src: string, list: Rect[], frame: number, cn: string): CSSProperties & { key: string; cn: string; src: string } => {
    const r = list[Math.min(frame, list.length - 1)];
    const stripW = Math.max(...list.map((f) => f[0] + f[2])), stripH = Math.max(...list.map((f) => f[1] + f[3]));
    return {
      key: cn, cn, src,
      left: left - r[4] * scale, top: top - r[5] * scale, width: r[2] * scale, height: r[3] * scale,
      backgroundImage: `url("${src}")`, backgroundSize: `${stripW * scale}px ${stripH * scale}px`,
      backgroundPosition: `${-r[0] * scale}px ${-r[1] * scale}px`,
    };
  };
  const weapon = layer(`${BASE}weapon-dot/anim/${dot}.webp`, frames, motion ? frameAt(motion, tick).frame : 0, "oshiro-wfig__weapon");
  const fig = figFrames && unit != null
    ? layer(`${BASE}weapon-dot/holder/${unit}.webp`, figFrames, data.figure ? frameAt(data.figure, tick).frame : 0, "oshiro-wfig__holder")
    : null;
  const order = data.behind.includes(id) ? [weapon, fig] : [fig, weapon];
  return (
    <span className={cls} style={box}>
      {order.map((l) => {
        if (!l) return null;
        const { key, cn, src: _src, ...style } = l;
        return <span key={key} className={cn} style={style} />;
      })}
    </span>
  );
}
