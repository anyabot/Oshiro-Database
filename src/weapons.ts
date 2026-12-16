// Equipment (武器): public/data/weapons.json.
import { createJsonLoader, useJson } from "@altterisk/game-hub/data";
import type { EffectDefs } from "./effects";
import type { RawRow } from "./types";

export interface WeaponSource {
  /** unit · drop · first_clear · achievement · login · login_beginner · mission · campaign · exchange · shop ·
   *  tower · vote · rental · pack · summon · summon_step · bead · evolution */
  kind: string;
  /** a date, title, condition text, score or level, by kind */
  detail?: string | number;
  quest?: number;
  card?: number;
  weapon?: number;
  /** strengthening level it comes with (+n) */
  plus?: number;
  count?: number;
  cost?: number;
  date?: string;
  until?: string;
  votes?: number;
}

export interface Weapon {
  id: number;
  name: string;
  /** English name, null where none */
  name_en?: string | null;
  type: number;
  rarity: number;
  /** its pixel-art sprite (public/weapon-dot/<dot>.webp) */
  dot?: number;
  /** Weapon.Type: 0 equipment, 1 initial / dedicated gear, 2 upgrade material (霊鋼石); 3 reward placeholder */
  kind: number;
  stats: Partial<Record<StatKey, number>>;
  text?: string | null;
  ability: RawRow[];
  evolution?: number;
  evolved_from?: number;
  special?: { castles: number[]; stats: Partial<Record<StatKey, number>>; ability: RawRow[] };
  sources: WeaponSource[];
  raw: RawRow;
}

export interface WeaponData { types: Record<string, string>; weapons: Weapon[] }

export type StatKey = "atk" | "speed" | "range" | "targets" | "def" | "block" | "hp" | "regen";
/** Stat corrections in display order; attack speed is a percentage (「攻撃速度+30%」 = 30). */
export const STAT_KEYS: StatKey[] = ["hp", "atk", "def", "regen", "range", "speed", "targets", "block"];

const loader = createJsonLoader({ urls: (n) => [`${import.meta.env.BASE_URL}data/${n}.json`] });
export const useWeapons = () => useJson<WeaponData>(loader, "weapons");
/** A stand motion: its length in ticks (60 a second) and [tick, frame] keys. */
export type Motion = [length: number, keys: [tick: number, frame: number][]];

/** How the game's equipment screen draws each weapon: the grey stand-in figure per weapon type (`view`), the frame
 *  strips of each figure (`holder`) and weapon sprite (`anim`: [x, y, w, h, anchor x, anchor y] per frame), the
 *  weapons drawn behind the figure (`behind`), each weapon's stand motion where it is not 101 (`motion`), the
 *  motions' timings (`motions`) and the figure's (`figure`). */
export interface WeaponDots {
  view: Record<string, number>;
  holder: Record<string, [number, number, number, number, number, number][]>;
  anim: Record<string, [number, number, number, number, number, number][]>;
  behind: number[];
  motion: Record<string, number>;
  motions: Record<string, Motion>;
  figure: Motion | null;
}
export const useWeaponDots = () => useJson<WeaponDots>(loader, "weapon_dot");

/** Source kinds grouped for the filter. */
export const SOURCE_GROUPS: { value: string; kinds: string[] }[] = [
  { value: "unit", kinds: ["unit"] },
  { value: "stage", kinds: ["drop", "first_clear", "achievement"] },
  { value: "exchange", kinds: ["exchange", "shop", "tower", "vote", "rental"] },
  { value: "pack", kinds: ["pack"] },
  { value: "summon", kinds: ["summon", "summon_step", "bead"] },
  { value: "login", kinds: ["login", "login_beginner", "mission", "campaign"] },
  { value: "evolution", kinds: ["evolution"] },
  { value: "none", kinds: [] },
];

export function sourceGroups(w: Weapon): string[] {
  if (!w.sources.length) return ["none"];
  return SOURCE_GROUPS.filter((g) => w.sources.some((s) => g.kinds.includes(s.kind))).map((g) => g.value);
}

/** A weapon's name without its version mark: 疾風の扇(固定), 疾風の扇[改] -> 疾風の扇. */
const baseName = (name: string) => name.replace(/(\(固定\)|\[改\])$/, "");

/** Castle girls each weapon can be searched by: those it is the dedicated gear of, those it has a bonus for, and
 *  for equipment, those whose dedicated gear is the same weapon (疾風の扇 and クリフォ's own 疾風の扇(固定)). */
export function weaponGirls(weapons: Weapon[]): Map<number, number[]> {
  const own = (w: Weapon) => w.sources.flatMap((s) => (s.kind === "unit" && s.card ? [s.card] : []));
  const byName = new Map<string, number[]>();
  for (const w of weapons) {
    const cards = own(w);
    if (cards.length && w.name) byName.set(baseName(w.name), [...(byName.get(baseName(w.name)) ?? []), ...cards]);
  }
  return new Map(weapons.map((w) => [
    w.id, [...new Set([...own(w), ...(w.special?.castles ?? []), ...(w.name ? byName.get(baseName(w.name)) ?? [] : [])])],
  ]));
}

/** WeaponAbility rows in Ability.atb's shape (like EnemyAbility rows, but each row keeps its AbilityType).
 *  A row whose UnitEffect is itself a trigger of the same kind (AbilityType 12 + UnitEffect type 12 =
 *  「被攻撃時」) is said once: the outer AbilityType becomes a plain passive. */
export function weaponAbilityRows(rows: RawRow[], defs: EffectDefs): RawRow[] {
  return rows.map((r) => {
    const ue = r.AbilityEffectType ? defs.unit_effect[String(r.AbilityEffectType)] : undefined;
    const at = Number(r.AbilityType ?? 1);
    const o: RawRow = { AbilityType: ue && ue[0] === at ? 1 : at };
    if (r.AbilityTargetType) o.AbilityTargetType = r.AbilityTargetType;
    if (r.AbilityAreaType) o.AbilityAreaType = r.AbilityAreaType;
    if (r.AbilityEffectType) o.UnitEffectID = r.AbilityEffectType;
    if (r.AbilityDetailType) o.AbilityTypeDetail = r.AbilityDetailType;
    if (r.AbilityDetailValue) o.AbilityEffectDetail = r.AbilityDetailValue;
    for (const k of ["EffectValue", "LimitValue", "EachGrowUp", "Passive", "DurationInMillis"]) if (r[k]) o[k] = r[k];
    return o;
  });
}

/** The shots a weapon swaps in for the castle girl's own (Weapon.MissileID / SpreadMissileID) that carry something
 *  (an ailment, a slow, extra damage): their changes land on the enemy hit, as a class's own missile does. */
export function weaponShots(w: Weapon, defs: EffectDefs): { spread: boolean; id: number }[] {
  return (["MissileID", "SpreadMissileID"] as const)
    .map((f) => ({ spread: f === "SpreadMissileID", id: Number(w.raw[f] ?? 0) }))
    .filter(({ id }) => id > 0 && !!(defs.missiles[id]?.length || defs.missile_cc?.[id] || defs.missile_dde?.[id]));
}

export const weaponDotUrl = (dot: number) => `${import.meta.env.BASE_URL}weapon-dot/${dot}.webp`;
export const weaponIconUrl = (type: number) => `${import.meta.env.BASE_URL}ui-icon/weapon/${type}.webp`;
