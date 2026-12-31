// What changes while a castle girl is transformed: her effects at a renovation tier against those of the card she
// turns into, at the same tier. What both have is left out.
import { describeRow, motionHits, rowBases, shotKind, specialAttackAbility, specialAttackBonus, specialAttackContext, type EffectDefs, type RowContext, type RowKind, type Sentence } from "./effects";
import type { UiKey } from "./i18n";
import type { Ability, FieldLink, Form, RawRow, Stratagem, UnitDetail } from "./types";

export interface DiffRow { slot: UiKey; r: RawRow; s: Sentence; link?: FieldLink }
/** `from` / `to`: the value before and during the transformation. */
export interface DiffStat { label: UiKey; from: string; to: string }
export interface TransformDiff { stats: DiffStat[]; added: DiffRow[]; removed: DiffRow[] }

/** A slot at a tier: its own value, else the one carried over from an earlier tier. */
const slotAt = <K extends keyof Form>(u: UnitDetail, k: K, tier: number): Form[K] | undefined =>
  [...u.forms].filter((f) => f.tier <= tier && f[k]).sort((a, b) => b.tier - a.tier)[0]?.[k];

// sentences about how she is drawn, or that say nothing: no change worth a line
const NOISE = /stand motion|attack motion → variant|walking motion|walk-start motion|walk-end motion|visual effect #|plays voice|battle motion set|attack method \(|stat 402|\(no extra effects\)/;

function effectRows(u: UnitDetail, tier: number, defs: EffectDefs): DiffRow[] {
  const out: DiffRow[] = [];
  const add = (slot: UiKey, rows: RawRow[] | undefined, kind: RowKind = "ability", links?: Record<string, FieldLink>, ctx?: RowContext) => {
    const bases = rowBases(rows ?? []);
    (rows ?? []).forEach((r, i) => out.push({ slot, r, s: describeRow(r, kind, defs, links?.[String(i)], bases[i], ctx), link: links?.[String(i)] }));
  };
  const ability = (slot: UiKey, a: Ability | null | undefined, ctx?: RowContext) => {
    if (!a || a.missing) return;
    add(slot, a.effects, "ability", a.field_links, ctx);
    for (const sub of Object.values(a.activates ?? {})) ability(slot, sub);
  };
  const sa = slotAt(u, "special_attack", tier);
  ability("specialty", slotAt(u, "ability", tier), { specialBonus: specialAttackBonus(sa, u.general_ability) });
  ability("onDefeat", slotAt(u, "defeated", tier));
  if (sa?.raw) add("specialAttack", [sa.raw], "special_attack", undefined, specialAttackContext(sa));
  ability("specialAttack", sa && specialAttackAbility(sa.raw, sa.ability));
  ability("classAbility", u.class_ability);
  ability("generalAbility", u.general_ability);
  ability("beforeAttack", u.before_attack);
  ability("movingAttack", u.moving_attack?.ability);
  add("weapon", [...new Set(u.weapon_shots ?? [])].map((m) => ({ AbilityType: 6, AbilityTypeDetail: 2, AbilityAreaType: 1, AbilityTargetType: 2, EffectValue: m })));
  return out;
}

// the same hits played by another motion are no change
const same = (t: string) => t.replace(/attack motion #\d+/, "attack motion");

/** The rows of `a` with only the sentences `b` does not have (each sentence of `b` answers one of `a`). */
function minus(a: DiffRow[], b: DiffRow[]): DiffRow[] {
  const left = new Map<string, number>();
  for (const x of b) for (const t of x.s.text.map(same)) left.set(t, (left.get(t) ?? 0) + 1);
  return a.flatMap((x) => {
    const text = x.s.text.filter((t) => {
      const n = left.get(same(t)) ?? 0;
      if (n) left.set(same(t), n - 1);
      return !n && !NOISE.test(t);
    });
    return text.length ? [{ ...x, s: { ...x.s, text } }] : [];
  });
}

export const hasMotion = (s: Stratagem) => Number(s.effect?.row.AttackMotionID) > 0;
export const transforms = (s: Stratagem) => !!(s.effect?.row.TransformEnabled || s.effect?.row.TransformEnabledCT);

/** Hits per attack of her weapon: its attack motion, else its description (「4連続で攻撃」). 0 for a constant aura. */
function weaponHits(u: UnitDetail, defs: EffectDefs): number {
  if (shotKind(u) === "aura") return 0;
  const m = u.weapon_motions?.[0];
  return (m && motionHits(defs, m)?.hits) || Number(/(\d+)連続(?:で|の)?(?:術)?攻撃/.exec(u.weapon?.description ?? "")?.[1]) || 1;
}

export function transformDiff(u: UnitDetail, tw: UnitDetail, tier: number, defs: EffectDefs): TransformDiff {
  const before = effectRows(u, tier, defs), during = effectRows(tw, tier, defs);
  const stats: DiffStat[] = [];
  const stat = (label: UiKey, from: string, to: string) => { if (from !== to) stats.push({ label, from, to }); };
  const a = u.class ?? {}, b = tw.class ?? {};
  const n = (r: RawRow, k: string) => Number(r[k]) || 0;
  stat("weapon", u.weapon?.name ?? "—", tw.weapon?.name ?? "—");
  const range = (r: RawRow, k: string) => `${n(r, `Initial${k}`)}–${n(r, `Max${k}`)}`;
  for (const [label, k] of [["hp", "Health"], ["atk", "Attack"], ["def", "Defense"], ["regen", "Regeneration"]] as const) stat(label, range(a, k), range(b, k));
  for (const [label, k] of [["range", "AttackRange"], ["targets", "MaxTarget"], ["block", "BlockCount"]] as const) stat(label, String(n(a, k)), String(n(b, k)));
  // a stratagem's own attack motion replaces the transformed weapon's; stratagems that disagree say it themselves,
  // as does a skill with a motion of its own (a special attack's motion is not her weapon's)
  const own = new Set((slotAt(u, "stratagems", tier) ?? []).filter(transforms)
    .map((s) => (hasMotion(s) ? motionHits(defs, Number(s.effect!.row.AttackMotionID))?.hits ?? 1 : 0)));
  const from = weaponHits(u, defs), to = [...own].find(Boolean) ?? weaponHits(tw, defs);
  const inSkill = during.some((x) => x.slot !== "specialAttack" && x.s.text.some((l) => l.includes("attack motion #")));
  if (from && to && weaponHits(tw, defs) && own.size <= 1 && !inSkill) stat("hitsPerAttack", String(from), String(to));
  return { stats, added: minus(during, before), removed: minus(before, during) };
}
