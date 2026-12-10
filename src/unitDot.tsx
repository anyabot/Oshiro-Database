// A castle girl's battle sprite (ドット) as the battle draws it: her sheet's attack, stand and walk animations,
// each frame placed anchor on anchor and played on her class's motions (60 ticks a second). Animations without a
// motion step one frame every 10 ticks, the rate of the stand and walk motion most classes use.
import type { CSSProperties } from "react";
import { createJsonLoader, useJson } from "@altterisk/game-hub/data";
import { frameAt, useTick, type Rect } from "./dotClock";
import type { Motion } from "./weapons";

const BASE = import.meta.env.BASE_URL;
const loader = createJsonLoader({ urls: (n) => [`${BASE}data/${n}.json`] });

/** unit/<id>.json `dot`: the sheet, the motions her class gives each animation kind, and her 改弐 sheet. */
export interface UnitDotInfo {
  id: number;
  motions?: Record<string, Motion>;
  reno2?: number;
}

/** Animation kinds in the sheet: 1 attack, 2 stand, 3 walk; 10 / 12 / 14 the same for the switch form. */
export const DOT_KINDS = { attack: 1, stand: 2, walk: 3 } as const;
export const SWITCH_OFFSET: Record<number, number> = { 1: 10, 2: 12, 3: 14 };

export const useUnitDotFrames = (dot: number | null) =>
  useJson<Record<string, Rect[]>>(loader, dot == null ? null : `unit-dot/${dot}`);

const steady = (n: number): Motion => [n * 10, Array.from({ length: n }, (_, i) => [i * 10, i] as [number, number])];

/** Integer scale (pixel art) that fits `max`, at least 1, at most `cap`. */
function fit(w: number, h: number, max: number, cap: number): number {
  const s = Math.min(max / w, max / h);
  return s >= 1 ? Math.min(cap, Math.floor(s)) : s;
}

/** The whole picture's size: every animation's frames side by side, one row each. */
export function sheetSize(all: Record<string, Rect[]>): [number, number] {
  const rs = Object.values(all).flat();
  return [Math.max(...rs.map((r) => r[0] + r[2])), Math.max(...rs.map((r) => r[1] + r[3]))];
}

/** The scale every animation of a sheet shares, so the girl keeps one size across them. */
export function sharedScale(all: Rect[][], max = 192, cap = 3): number {
  return Math.min(...all.map((frames) => {
    const x0 = Math.min(...frames.map((r) => -r[4])), y0 = Math.min(...frames.map((r) => -r[5]));
    const x1 = Math.max(...frames.map((r) => r[2] - r[4])), y1 = Math.max(...frames.map((r) => r[3] - r[5]));
    return fit(x1 - x0, y1 - y0, max, cap);
  }));
}

export function UnitDotAnim({ dot, frames, size, motion, scale: fixed, max = 192, cap = 3, label }: {
  dot: number; frames: Rect[]; size: [number, number]; motion?: Motion; scale?: number; max?: number; cap?: number; label: string;
}) {
  const m = motion ?? steady(frames.length);
  const tick = useTick([frames.length > 1 ? m : undefined]);
  const x0 = Math.min(...frames.map((r) => -r[4])), y0 = Math.min(...frames.map((r) => -r[5]));
  const x1 = Math.max(...frames.map((r) => r[2] - r[4])), y1 = Math.max(...frames.map((r) => r[3] - r[5]));
  const scale = fixed ?? fit(x1 - x0, y1 - y0, max, cap);
  const w = Math.ceil((x1 - x0) * scale), h = Math.ceil((y1 - y0) * scale);
  const r = frames[Math.min(frameAt(m, tick).frame, frames.length - 1)];
  const src = `${BASE}unit-dot/${dot}.webp`;
  const style: CSSProperties = {
    left: (-r[4] - x0) * scale, top: (-r[5] - y0) * scale, width: r[2] * scale, height: r[3] * scale,
    backgroundImage: `url("${src}")`, backgroundSize: `${size[0] * scale}px ${size[1] * scale}px`,
    backgroundPosition: `${-r[0] * scale}px ${-r[1] * scale}px`,
  };
  return (
    <span className="oshiro-udot" role="img" aria-label={label} style={{ width: w, height: h }}>
      <span style={style} />
    </span>
  );
}

/** One sheet's animations in a row: attack, stand, walk (and the switch form's when `switchForm`). */
function SheetRow({ dot, motions, switchForm, labels }: {
  dot: number; motions?: Record<string, Motion>; switchForm: boolean; labels: { stand: string; attack: string; walk: string };
}) {
  const { data } = useUnitDotFrames(dot);
  if (!data) return <div className="oshiro-udot-row" aria-busy="true" />;
  const size = sheetSize(data);
  const order: [string, number][] = [[labels.stand, DOT_KINDS.stand], [labels.attack, DOT_KINDS.attack], [labels.walk, DOT_KINDS.walk]];
  const shown = order
    .map(([label, k]) => [label, switchForm ? SWITCH_OFFSET[k] : k] as const)
    .filter(([, k]) => data[String(k)]?.length);
  const scale = sharedScale(shown.map(([, k]) => data[String(k)]));
  return (
    <div className="oshiro-udot-row">
      {shown.map(([label, k]) => (
        <figure key={k} className="oshiro-udot-card">
          <UnitDotAnim dot={dot} frames={data[String(k)]} size={size} scale={scale} motion={motions?.[String(k)]} label={label} />
          <figcaption className="muted small">{label}</figcaption>
        </figure>
      ))}
    </div>
  );
}

/** The battle sprite block of a castle girl page: her base sheet, her switch form, her 改弐 sheet. */
export function UnitDotSection({ info, hasSwitch, weaponNote, t }: {
  info: UnitDotInfo; hasSwitch: boolean; weaponNote: string | null;
  t: { stand: string; attack: string; walk: string; switchForm: string; reno2: string };
}) {
  const { data } = useUnitDotFrames(info.id);
  const switchForm = hasSwitch && !!data && ["10", "12", "14"].some((k) => data[k]?.length);
  return (
    <div className="oshiro-udot-block">
      <SheetRow dot={info.id} motions={info.motions} switchForm={false} labels={t} />
      {switchForm && (
        <>
          <p className="muted small oshiro-udot-sub">{t.switchForm}</p>
          <SheetRow dot={info.id} motions={info.motions} switchForm labels={t} />
        </>
      )}
      {info.reno2 != null && (
        <>
          <p className="muted small oshiro-udot-sub">{t.reno2}</p>
          <SheetRow dot={info.reno2} motions={info.motions} switchForm={false} labels={t} />
        </>
      )}
      {weaponNote && <p className="muted small">{weaponNote}</p>}
    </div>
  );
}
