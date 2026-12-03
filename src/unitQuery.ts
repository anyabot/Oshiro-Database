// The castle girl list's search keywords for game-hub's compileQuery (r>=5 w:bow t:夏 buff:atk>=20 ...).
import {
  QUERY_MESSAGES_JA, QUERY_OP_LABEL, isQueryEquality, pickQueryOptions, queryCompare, queryDateField, queryFlagField, queryNorm as norm,
  queryNumberField, queryOptionField, queryTextField, splitQueryComparison,
  type QueryFieldHandler, type QueryMessages, type QueryOp, type QueryOption, type QuerySpec,
} from "@altterisk/game-hub";
import { textMatch } from "@altterisk/game-hub/filters";
import { TERRAINS, isMainWeapon, placementTags, terrainParts } from "./data";
import { CATEGORY_EN, REGION_EN, TRAIT_EN, WEAPON_EN, CASTLE_EN } from "./labels";
import { clauseJa, hasEnglish } from "./effectsJa";
import { getLang } from "./i18n";
import type { BuffData, BuffRow } from "./buffData";
import type { Meta, UnitIndexEntry } from "./types";

export interface UnitQueryData {
  meta: Meta | null | undefined;
  /** added.json unit dates (YYYY-MM-DD), for date: and year: */
  added: Record<string, string> | null | undefined;
  /** buffs.json, once loaded: only the effect fields need it */
  buffs: BuffData | null | undefined;
}

type H = QueryFieldHandler<UnitIndexEntry>;
type Opt<V> = QueryOption<V>;
const T = (en: string, ja: string) => (getLang() === "ja" ? ja : en);
const op = (o: QueryOp) => QUERY_OP_LABEL[o];

export const queryMessages = (): Partial<QueryMessages> => (getLang() === "ja" ? QUERY_MESSAGES_JA : {});

// effect shorthands -> the English effect name in buffs.json keys
const EFFECT_ALIAS: Record<string, string> = {
  atk: "ATK", attack: "ATK", def: "DEF", defense: "DEF", hp: "Max HP", range: "Range", rng: "Range",
  speed: "Attack speed", aspd: "Attack speed", gap: "Attack gap", targets: "Targets", dmg: "Damage dealt", damage: "Damage dealt",
  taken: "Damage taken", regen: "Regen", heal: "Healing given", healing: "Healing given", cd: "Stratagem cooldown",
  cooldown: "Stratagem cooldown", move: "Move speed", block: "Block", stealth: "Can't be targeted (隠密)",
  untargetable: "Can't be targeted (隠密)", taunt: "Priority target (taunt)", drain: "HP drain (% of damage dealt)",
  redeploy: "Redeploy time", ignore: "DEF ignore", evasion: "Evasion (回避)", dodge: "Evasion (回避)",
  barrier: "Barrier (バリア)", knockback: "Knockback (後退)", magic: "Attacks become magic (術攻撃化)",
  yokai: "Anti-yokai attacks (妖怪特攻)", flying: "Hits flying enemies (飛行攻撃)", direct: "Direct-hit bonus",
  splash: "Splash damage rate", counter: "Counter attack (反撃)", reflect: "Damage reflection (反射)",
};

/** Field names whose terms need buffs.json. */
export const BUFF_FIELDS = ["buff", "buffs", "debuff", "debuffs", "skill", "strat", "stratagem", "self", "team", "fx"];
export const needsBuffs = (fields: Set<string>) => BUFF_FIELDS.some((f) => fields.has(f));
/** A query that names a hidden kind of entry (is:npc, is:twin, is:transformed) shows those entries. */
export const namesHidden = (q: string) => /(^|[\s(])is[:=]\s*"?(npc|twin|transform)/i.test(q);

type Scope = (r: BuffRow) => boolean;

/** buff:atk  buff:atk>=50  buff:"damage taken-"  buff:atk%>=20 */
function effectField(what: [string, string], scope: Scope, data: UnitQueryData,
  byUnit: () => Map<number, BuffRow[]>, effectOpts: () => Opt<string>[]): H {
  return (o, value) => {
    if (!isQueryEquality(o)) return T(`put the comparison after the effect: ${what[0]}:atk>=50.`, `比較は効果の後に: buff:atk>=50`);
    const cmp = splitQueryComparison(value);
    // a % after the number (atk>=20%) or the name (atk%>=20) counts only percentages
    let pct = cmp.op !== undefined && /%$/.test(value);
    let name = cmp.name;
    if (cmp.op !== undefined && name.endsWith("%")) { pct = true; name = name.slice(0, -1); }
    // a trailing + or - picks the direction: raised (buff:atk+) or lowered (buff:atk-)
    const dir = /[+-]$/.test(name) && name.length > 1 ? name.slice(-1) : "";
    if (dir) name = name.slice(0, -1);
    const any = norm(name) === "any" || name === "";
    let keys: Set<string> | null = null;
    let label = T("(any)", "(すべて)");
    if (!any) {
      if (!data.buffs) return { test: () => false, label: T(`${what[0]} ${name} (loading)`, `${what[1]} ${name}(読み込み中)`) };
      const alias = EFFECT_ALIAS[norm(name)];
      const opts = effectOpts();
      const hit = alias ? opts.filter((x) => x.names[0] === alias) : pickQueryOptions(opts, name);
      if (!hit.length) return T(`no effect matches "${name}".`, `「${name}」に一致する効果がありません。`);
      keys = new Set(hit.map((x) => x.value));
      label = hit.length > 3 ? `${hit.slice(0, 3).map((x) => x.label).join(" / ")} …` : hit.map((x) => x.label).join(" / ");
    }
    const neg = o === "!=";
    const amount = (r: BuffRow) => {
      const unit = r.k.split("|")[2];
      const v = Math.max(Math.abs(r.v), Math.abs(r.mx ?? 0));
      // ×1.3 counts as 30 (%)
      return unit === "×" ? Math.round(Math.abs(r.v - 1) * 1000) / 10 : v;
    };
    const match = (r: BuffRow) => {
      if (!scope(r)) return false;
      const [key, d, unit] = r.k.split("|");
      if (keys && !keys.has(key)) return false;
      if (dir && d !== dir) return false;
      if (cmp.op === undefined) return true;
      if (pct && unit !== "%" && unit !== "×") return false;
      return queryCompare(cmp.op, amount(r), cmp.num!);
    };
    const dirLabel = dir === "+" ? " ↑" : dir === "-" ? " ↓" : "";
    return {
      test: (u) => (byUnit().get(u.id) ?? []).some(match) !== neg,
      label: `${neg ? T("no ", "なし ") : ""}${T(what[0], what[1])} ${label}${dirLabel}${cmp.op ? ` ${op(cmp.op) || "= "}${cmp.num}${pct ? "%" : ""}` : ""}`,
    };
  };
}

export const IS_VALUES: Record<string, { en: string; ja: string; test: (u: UnitIndexEntry) => boolean }> = {
  kai: { en: "has a Kai", ja: "改築あり", test: (u) => u.renovation >= 1 },
  kaini: { en: "has a Kai Ni", ja: "改弐あり", test: (u) => u.renovation === 2 },
  water: { en: "placeable on water", ja: "水上配置可", test: (u) => !!u.water },
  boat: { en: "placeable on boats", ja: "舟配置可", test: (u) => !!u.boat },
  collab: { en: "collab weapon", ja: "コラボ武器", test: (u) => u.weapon != null && !isMainWeapon(u.weapon) },
  npc: { en: "NPC / token", ja: "NPC・トークン", test: (u) => !!u.npc && !u.dup_of && !u.transform_of },
  twin: { en: "twin entry", ja: "重複エントリ", test: (u) => !!u.dup_of },
  transformed: { en: "transformed form", ja: "変身後", test: (u) => !!u.transform_of },
};

export function unitQuerySpec(units: readonly UnitIndexEntry[], data: UnitQueryData): QuerySpec<UnitIndexEntry> {
  const meta = data.meta ?? undefined;
  const ja = getLang() === "ja";
  const once = <X,>(f: () => X) => { let v: X | undefined; return () => (v ??= f()); };
  const present = once(() => {
    const w = new Set<number>(), r = new Set<number>(), t = new Set<number>(), c = new Set<number>();
    for (const u of units) {
      if (u.weapon) w.add(u.weapon);
      if (u.region) r.add(u.region);
      u.traits?.forEach((x) => t.add(x));
      c.add(u.category);
    }
    return { w, r, t, c };
  });
  const idOpts = (ids: Set<number>, jp: (id: number) => string | undefined, en: (jp: string, id: number) => string | undefined) =>
    [...ids].sort((a, b) => a - b).map((id): Opt<number> => {
      const j = jp(id);
      const e = j ? en(j, id) : en("", id);
      // an unnamed one (a trait the game gives no name) still answers to its id
      return { value: id, label: (ja ? j ?? e : e ?? j) ?? `#${id}`, names: [e, j, String(id)].filter((x): x is string => !!x) };
    });
  const weapons = once(() => idOpts(present().w, (id) => meta?.weapons[id], (jp) => WEAPON_EN[jp]));
  const regions = once(() => idOpts(present().r, (id) => meta?.regions[id], (jp) => REGION_EN[jp]));
  const categories = once(() => idOpts(present().c, (id) => meta?.categories[id], (_jp, id) => CATEGORY_EN[id]));
  const traits = once(() => idOpts(present().t, (id) => meta?.traits[id]?.label ?? undefined, (jp) => TRAIT_EN[jp]));
  const terrains = (): Opt<string>[] => TERRAINS.map((x) => {
    const en = x.jp === "無属性" ? "None" : CASTLE_EN[x.jp] ?? x.slug;
    return { value: x.slug, label: ja ? x.jp : en, names: [x.slug, en, x.jp] };
  });
  const placements = (): Opt<string>[] => [
    { value: "melee", label: T("melee", "近接"), names: ["melee", "近接"] },
    { value: "ranged", label: T("ranged", "遠隔"), names: ["ranged", "遠隔"] },
    { value: "both", label: T("both", "両方"), names: ["both", "両方"] },
    { value: "water", label: T("water", "水上"), names: ["water", "水上"] },
    { value: "boat", label: T("boat", "舟"), names: ["boat", "舟"] },
  ];

  // buffs.json rows by castle girl, and the effects as options (English name, Japanese wording, key)
  const byUnit = once(() => {
    const m = new Map<number, BuffRow[]>();
    for (const r of data.buffs?.rows ?? []) { const l = m.get(r.u); if (l) l.push(r); else m.set(r.u, [r]); }
    return m;
  });
  const effectOpts = once((): Opt<string>[] => Object.entries(data.buffs?.keys ?? {}).map(([k, en]) => {
    const jaName = clauseJa(en);
    const j = jaName && !hasEnglish(jaName) ? jaName : "";
    // "Barrier (バリア)": the bare English and the game's word answer too
    const paren = /^(.*?) \(([^)]*[^\x00-\x7f][^)]*)\)$/.exec(en);
    return { value: k, label: ja && j ? j : en, names: [en, ...(paren ? [paren[1], paren[2]] : []), ...(j ? [j] : []), k] };
  }));
  const ally: Scope = (r) => r.sd === "a";
  const enemy: Scope = (r) => r.sd === "e";
  const fromSlot = (sl: string): Scope => (r) => r.sl === sl;

  const date = (u: UnitIndexEntry) => data.added?.[String(u.id)] ?? "";
  const nameHay = (u: UnitIndexEntry) => [u.name, u.name_en, u.ruby];

  const rarity: H = (o, value) => {
    const n = Number(value.replace(/^[★☆*]/, ""));
    if (!Number.isInteger(n) || n < 1 || n > 9) return T("rarity is 1 to 9 (★1 … ★9).", "レア度は1〜9 (★1〜★9)。");
    return { test: (u) => queryCompare(o, u.rarity, n), label: `${T("rarity", "レア度")} ${op(o)}★${n}` };
  };
  const kai: H = (o, value) => {
    const w = norm(value);
    const n = /^(0|none|no|base|なし|未改築)$/.test(w) ? 0 : /^(1|kai|改|改壱)$/.test(w) ? 1 : /^(2|kaini|kai ni|改弐)$/.test(w) ? 2 : NaN;
    if (Number.isNaN(n)) return T("kai is 0 (none), 1 (Kai) or 2 (Kai Ni).", "改は 0 (なし)、1 (改壱)、2 (改弐)。");
    return { test: (u) => queryCompare(o, u.renovation, n), label: `${T("renovation", "改築")} ${op(o)}${[T("none", "なし"), T("Kai", "改壱"), T("Kai Ni", "改弐")][n]}` };
  };

  const fields: Record<string, H> = {
    name: queryTextField(T("name", "名前"), nameHay),
    r: rarity,
    w: queryOptionField(T("weapon", "武器"), weapons, (u) => (u.weapon ? [u.weapon] : [])),
    ter: queryOptionField(T("terrain", "城属性"), terrains, (u) => terrainParts(meta, u.terrain).map((x) => x.slug)),
    reg: queryOptionField(T("region", "地域"), regions, (u) => (u.region ? [u.region] : [])),
    t: queryOptionField(T("tag", "特性"), traits, (u) => u.traits ?? []),
    cat: queryOptionField(T("category", "分類"), categories, (u) => [u.category]),
    place: queryOptionField(T("placement", "配置"), placements, (u) => placementTags(u)),
    kai,
    cost: queryNumberField(T("cost", "コスト"), (u) => u.cost),
    id: queryNumberField("ID", (u) => u.id),
    cv: queryTextField(T("voice", "声優"), (u) => [u.va, u.va_en]),
    year: queryDateField(T("added", "追加日"), date, { year: true }),
    date: queryDateField(T("added", "追加日"), date),
    is: queryFlagField(
      Object.fromEntries(Object.entries(IS_VALUES).map(([k, v]) => [k, { label: T(v.en, v.ja), test: v.test }])),
      { transform: "transformed" },
    ),
    buff: effectField(["buff", "バフ"], ally, data, byUnit, effectOpts),
    debuff: effectField(["debuff", "デバフ"], enemy, data, byUnit, effectOpts),
    self: effectField(["self buff", "自身バフ"], (r) => ally(r) && r.w === "Self", data, byUnit, effectOpts),
    team: effectField(["ally buff", "味方バフ"], (r) => ally(r) && r.w !== "Self", data, byUnit, effectOpts),
    skill: effectField(["skill effect", "特技効果"], fromSlot("skill"), data, byUnit, effectOpts),
    strat: effectField(["stratagem effect", "計略効果"], fromSlot("stratagem"), data, byUnit, effectOpts),
    fx: (_o, v) => ({
      // the skill / stratagem names and the receivers the buff ranking lists
      test: (u) => (byUnit().get(u.id) ?? []).some((r) => textMatch(v, [r.nm, r.w])),
      label: `${T("effect text", "効果テキスト")} "${v}"`,
    }),
  };
  return {
    fields,
    // longer spellings
    aliases: {
      n: "name", rarity: "r", weapon: "w", terrain: "ter", castle: "ter", region: "reg", tag: "t", trait: "t",
      category: "cat", placement: "place", pos: "place", renovation: "kai", va: "cv", voice: "cv", added: "date",
      buffs: "buff", debuffs: "debuff", stratagem: "strat",
    },
    text: (v) => ({ test: (u) => textMatch(v, [String(u.id), u.name, u.name_en, u.ruby, u.va, u.va_en]), label: `"${v}"` }),
    messages: queryMessages(),
  };
}
