// Readable effect rows, built only from game data:
//   smt     StatusModifierType.atb: each modifier code = stat + increase/decrease/set + value type
//   labels  the game's own wording for each code, mined from ability descriptions
//          : word, direction (上昇/低下…), unit (%/倍) and how
//           the printed number relates to the stored one. Mined words are marked "?".
import { createJsonLoader, useJson } from "@altterisk/game-hub/data";
import { JP_EN, WEAPON_EN, tagEN } from "./labels";
import type { Ability, FieldLink, RawRow } from "./types";

export interface MinedLabel {
  jp: string; n: number; of: number; ex: string[];
  /** "exe": defined by the game's code + name tables, not mined from text. */
  src?: string;
  dir?: "+" | "-"; unit?: string; form?: "raw" | "add" | "mul" | "milli";
}
export interface EffectDefs {
  smt: Record<string, [number, number, number, number, number]>;
  attack_bonus: Record<string, RawRow>;
  unit_effect: Record<string, [number, number]>;
  /** DealDamageEffect / OnTakeDamageEffect / OnGiveDamageEffect / ImmunityEffect rows by id. */
  effect_tables: Record<string, Record<string, RawRow>>;
  /** Missile.atb status modifiers: [code, value, millis] per slot. */
  missiles: Record<string, [number, number, number][]>;
  /** Missile.atb DamageRepeatNum + RepeatDamageDelayMillis (repeat hits after the first). */
  missile_repeat?: Record<string, [number, number]>;
  /** WeaponType.atb names by WeaponTypeID (damage-source tags: WeaponTypeTrigger). */
  weapon_types?: Record<string, string>;
  /** Missile.atb DealDamageEffectID + DealDamageEffectValue + DealDamageEffectDurationInMillis. */
  missile_dde?: Record<string, [number, number, number]>;
  /** Missile.atb CrowdControlType + DurationInMillis1. */
  missile_cc?: Record<string, [number, number]>;
  /** EnchantTargetSet.atb: set id -> its 発動対象 target codes. */
  target_sets?: Record<string, number[]>;
  /** Quest.atb Type -> example quest names. */
  quest_types?: Record<string, string[]>;
  /** class ability 6 motions: per shot of one attack [damage %, area around the target (0 = target only)] */
  motion_shots?: Record<string, [number, number, number][]>;
  /** Missile.atb NoDamage without a DealDamageEffectID: shots of attack motions that only carry an ailment or a debuff */
  missile_no_damage?: number[];
  /** AbilityText names of the abilities class ability 6/7 activates. */
  ability_names?: Record<string, string>;
  labels: Record<string, MinedLabel>;
}

const loader = createJsonLoader({ urls: (n) => [`${import.meta.env.BASE_URL}data/${n}.json`] });
export const useEffectDefs = () => useJson<EffectDefs>(loader, "effects");

/** Which table a row came from; decides which code vocabulary its fields use. */
export type RowKind = "ability" | "organized" | "always" | "quest" | "potential" | "enchant" | "enchant_set" | "special_attack" | "location" | "placement" | "other";

export interface Sentence {
  /** Plain sentences, one per effect on the row. */
  text: string[];
  /** Evidence for every mined word used ("" when the row uses none). */
  evidence: string[];
  /** Fields the sentences did not use. */
  rest: RawRow;
  /** The stat changes in the sentences, for the buff ranking. */
  facts: BuffFact[];
  /** Who each sentence's effects land on, where the describer knows it (index into text). */
  lineWho: ({ who: string; side: "ally" | "enemy" } | undefined)[];
}

/** One stat change a row makes, as the sentence states it. */
export interface BuffFact {
  /** "status:<StatusType>", or "dmg:dealt" / "dmg:taken" (OnGiveDamage / OnTakeDamage %). */
  key: string;
  /** "=" = set to a value ("Targets set to 2"); a set to 0 is filed as −100% */
  dir: "+" | "-" | "=";
  /** "%", "" (flat), "s" (seconds), "×" (the descriptions print it as a multiplier; v is then the multiplier) */
  unit: string;
  v: number;
  /** LimitValue of a growing or per-count row: the most it reaches. */
  max?: number;
  stack?: string;
  /** Who receives it ("Castle girls in range", "Self", "Enemies"…). */
  who: string;
  side: "ally" | "enemy";
  /** Index of the sentence in text. */
  line: number;
  /** Conditions, duration, chance… (the sentence's tail). */
  note?: string;
}

// Which side a target name is on: the game's own target names (ability / formation target labels).
// Ally names say 城娘 / 味方 / 自身 / 伏兵 / トークン / 舟 / 蔵 or name a castle type (…城); the rest
// are enemy types (敵, 兜, 妖怪, 魔物, enemy sets).
export function sideOfTarget(jp: string | undefined): "ally" | "enemy" {
  if (!jp) return "ally";
  if (/敵/.test(jp)) return "enemy";
  return /城娘|味方|自身|伏兵|トークン|舟|蔵|殿|城$|^\[/.test(jp) ? "ally" : "enemy";
}

// Target codes no game table names, named by every row that uses them (Japanese, worded through tagEN):
//   866  [正月]城娘: 「[正月]城娘には50%/60%の値を加算」 (2 of 2)
//   867  [夏]城娘: 「[夏]と自身の伏兵は加算値1.4倍」 (2 of 2); the 自身の伏兵 part is its own code-32 row there
//   4004 [魔女][JFW基地]城娘: formation 9074 「部隊の[魔女][JFW基地]の…」, abilities 「[魔女]には…」 (5 of 5)
//   4005 [能力者][魔術師][学園]城娘: 「自身と[能力者][魔術師][学園]への効果は1.4」 (4 of 4)
// Map effects (and deliberations) belong to the player's side, so the owner-relative codes read from it:
//   3  殿側ユニット: 「吸精: 殿側ユニットの計略使用までの時間増加」 has only a code-3 row
//   14 敵城娘: 「難攻不落: 敵城娘の被ダメージが減少」 has only a code-14 row
// 905: an enemy set chosen per stage. Its texts name a different enemy each time (セト, アヌビス, イシス,
// 「兜以外の敵」, 「大将兜以外」), and the exe registry has no entry for it, so it is not named
const GROUP_905 = "enemies in the stage-specific group (code 905)";
export const TEXT_TARGETS: Record<number, string> = {
  866: "[正月]城娘", 867: "[夏]城娘", 4004: "[魔女][JFW基地]城娘", 4005: "[能力者][魔術師][学園]城娘",
};
// 2 (自身) in a map effect carries the player's Ki effects (「気の自然回復量が50%低下」): your side
export const MAP_TARGETS: Record<number, string> = { 2: "殿側", 3: "殿側ユニット", 14: "敵城娘" };

/** A target code's Japanese name: the game's label, else one named by its texts. */
export function targetJp(defs: EffectDefs, code: number, map = false): string | undefined {
  if (map && MAP_TARGETS[code]) return MAP_TARGETS[code];
  return defs.labels[`target:${code}`]?.jp ?? defs.labels[`otarget:${code}`]?.jp ?? TEXT_TARGETS[code];
}

// StatusModifierType.ValueType: 4 = % that stacks with same-kind effects (its descriptions say
// 効果重複 / 同種効果と重複; the plain % type 2 almost never does), 2 = plain %, 1 = flat.
// The game's own item texts print ValueType 4/5 modifiers with "(重複可)" (stackable) and plain
// % modifiers (2/3) without it (Artifact/Supply effect descriptions).
// Proven in the exe (FUN_00549240 sorts entries, FUN_00547bc0 applies them): plain % (ValueType 2)
// increases/decreases of one status keep only the strongest increase and the strongest decrease;
// ValueType 3/4/5 entries are summed. Flat values (1) are summed too, except for the statuses in
// FLAT_MAX_STATUS, which also keep only the strongest.
const STACKING: Record<number, string> = { 4: "stacks", 5: "stacks", 3: "stacks", 2: "doesn't stack" };
/** Statuses that hold a count, not an amount: "% of" them reads as "per". */
const COUNT_STATUS: Record<number, string> = {
  505: "special-attack stock (1 stock = a full gauge)",
};

/** % cuts of a cost or a time (their only set-type modifiers 10402 / 10401): "Great Magic Ki cost −10%". */
const CUT_STATUS: Record<number, string> = { 10452: "Great Magic Ki cost", 10454: "Great Magic cooldown" };
/** Reduction / ignore percentages (set-type modifiers 901, 902, 17): "Physical damage reduction 50%". */
const AMOUNT_STATUS = new Set([302, 305, 203]);
/** Multipliers held in % (100 = ×1): AntiAirBonus, DirectHitBonus (override), DamageVsFlying. */
const MULT_STATUS = new Set([213, 223, 219]);

const FLAT_MAX_STATUS = new Set([105, 106, 108, 111, 113, 203, 210, 211, 212, 213, 214, 215, 216, 219, 220, 223,
  10107, 10201, 10206, 10405, 10452, 10454]);


// switches in those rows, worded from the game's own column names
const EFFECT_FLAGS: Record<string, string> = {
  PhysicalDamage: "physical", MagicDamage: "magic", TrueDamage: "true damage",
  MeleeAttack: "melee", RangedAttack: "ranged", AmbushAttack: "ambush units",
  AntiAir: "anti-air", AntiSpecter: "anti-yokai", AntiDemon: "anti-demon",
  IgnoreGiveDamage: "ignores damage-dealt modifiers", IgnoreTakeDamage: "ignores damage-taken modifiers",
  IgnoreAttackBonus: "ignores attack bonuses", IgnoreImmuneToDamageForEnemyGimmick: "ignores enemy damage immunity",
  MinDamage: "min damage",
};

// a row that lists every damage kind (物理/術/貫通) and both melee and ranged applies to all damage
const DAMAGE_KINDS = ["PhysicalDamage", "MagicDamage", "TrueDamage"];
// melee + ranged (+ ambush units) is every attacker: 「被ダメージが10%上昇」 rows set all three
const ATTACK_KINDS = ["MeleeAttack", "RangedAttack"];
const ATTACKERS = ["MeleeAttack", "RangedAttack", "AmbushAttack"];
/** The row's switches as words, leaving out complete sets (= no restriction). */
function restriction(row: RawRow): string[] {
  const all = (ks: string[]) => ks.every((k) => row[k]);
  return Object.keys(EFFECT_FLAGS).filter((k) => row[k])
    .filter((k) => !(DAMAGE_KINDS.includes(k) && all(DAMAGE_KINDS)) && !(ATTACK_KINDS.includes(k) && all(ATTACK_KINDS))
      && !(ATTACKERS.includes(k) && all(ATTACKERS)))
    .map((k) => EFFECT_FLAGS[k]);
}

// filled from effects.json weapon_types by describeRow (effectRow has no defs of its own)
let WEAPON_NAMES: Record<number, string> = {};

/** One DealDamage / OnTakeDamage / OnGiveDamage / Immunity row as text. */
function effectRow(table: string, row: RawRow, v: number, modifierText: (code: number, val: number) => string,
  ccName: (cc: number) => string = (cc) => `crowd control ${cc}`): string {
  const on = restriction(row);
  const ign = ["ignores damage-dealt modifiers", "ignores damage-taken modifiers", "ignores attack bonuses"];
  if (ign.every((x) => on.includes(x))) on.splice(on.indexOf(ign[0]), 0, "ignores all damage modifiers and attack bonuses");
  else if (on.includes(ign[0]) && on.includes(ign[1])) on.splice(on.indexOf(ign[0]), 0, "ignores damage-dealt and damage-taken modifiers");
  if (on.some((x) => x.startsWith("ignores all") || x.startsWith("ignores damage-dealt and"))) {
    for (const x of ign) if (on.includes(x) && !(x === ign[2] && !on.some((y) => y.startsWith("ignores all")))) on.splice(on.indexOf(x), 1);
  }
  const ms = (k: string) => (typeof row[k] === "number" ? (row[k] as number) / 1000 : 0);
  const extra: string[] = [];
  if (ms("IntervalInMillis")) extra.push(`every ${ms("IntervalInMillis")}s`);
  if (row.CrowdControl) extra.push(`inflicts ${ccName(Number(row.CrowdControl))}${ms("CrowdControlDurationInMillis") ? ` for ${ms("CrowdControlDurationInMillis")}s` : ""}`);
  if (row.MissileID) extra.push(`missile #${row.MissileID}`);
  if (row.WeaponTypeTrigger) {
    const jp = WEAPON_NAMES[Number(row.WeaponTypeTrigger)];
    extra.push(jp ? `${WEAPON_EN[jp] ?? jp} castle girls` : `weapon type ${row.WeaponTypeTrigger}`);
  }
  const tags = [...on, ...extra].join(", ");
  switch (table) {
    case "DealDamageEffect": {
      // FUN_00564cb0 registers type 1 -> FUN_00563700 (hit kind 11: independent damage, ATK clamped to the
      // global limits) and type 2 -> FUN_005638c0 (hit kind 4: an attack carrying the source's status set).
      // FUN_00564f20 picks the base by ValueType (1 ATK, 2 flat, 3 current HP, 4 max HP); FUN_00aedf40:
      // damage = value x base / 100, at least MinDamage. FUN_00564f20 reads ATK from its 2nd argument and
      // HP from its 3rd; both handlers pass the unit hit ([rec+4]) as the 3rd (type 2 swaps in the attacker
      // [rec] only for ValueType 1), so 3/4 are always the hit unit's HP: every text says 敵の現在耐久 / 最大耐久.
      const own = row.DealDamageEffectType === 2;
      const base: Record<number, string> = {
        1: "ATK", 3: "the target's current HP", 4: "the target's max HP",
      };
      const vt = Number(row.ValueType);
      // 0 damage: the hit only carries its crowd control (e.g. 15 s 麻痺 on every enemy)
      const ccPart = extra.find((x) => x.startsWith("inflicts "));
      if (!v && ccPart) return `${ccPart} (no damage)`;
      const amount = vt === 2 ? `${v}` : base[vt] ? `${fmt(v / 100)}× ${base[vt]}` : `${v} (value type ${vt})`;
      const kind = own ? "damage" : "independent damage";
      return `${kind} ${amount}${tags ? ` (${tags})` : ""}`;
    }
    case "OnTakeDamageEffect": {
      // OTD handlers FUN_00aee7f0..00aeea80 (struct[0] = type, [1] = ValueType: 2 flat, else %)
      const flat = row.ValueType === 2;
      const from = tags ? ` (from ${tags})` : "";
      switch (row.OTDEffectType) {
        case 1: return `when attacked${from}: counter for ${flat ? v : `${v}% of own ATK`}`;
        // counter damage: its texts say 「被攻撃時に敵の攻撃の100%をダメージとして反射」 (the attacker's ATK)
        case 2: return `when attacked${from}: counter damage ${flat ? v : `${v}% of the attacker's ATK`} (反射)`;
        // the game's items call this 障壁 (barrier): Supply 800 '殿障壁+3000'
        case 3: return `barrier${from}: blocks ${flat ? `up to ${v}` : `${v}%`} of the damage`;
        // 「全ての敵が受けるダメージを5000まで防ぐ」: a shield that absorbs up to v in total
        case 4: return `damage shield${from}: blocks up to ${v} damage in total`;
        case 5: return `when attacked${from}: damage split into hits of ${v}`;
        case 6: return `damage taken${from} ${flat ? `−${v}` : `−${v}%`}`;
        case 7: return `damage taken${from} ${flat ? `+${v}` : `+${v}%`}`;
        // 8-11 named from the AbilityType 3 rows that build them (FUN_00af72f0 -> FUN_00aee620(type, VT)):
        // 8 殿/蔵へのダメージを代わりに受ける, 9 攻撃を受ける度に耐久が1のみ減少, 10 攻撃を回避, 11 N以下のダメージを無効化
        case 8: return `damage aimed at them is taken by this unit instead${from}`;
        case 9: return `each hit${from} takes only 1 HP (value ${v})`;
        case 10: return `evades attacks${from}`;
        case 11: return `hits${from} of ${v} damage or less are nullified`;
      }
      return `when taking damage: effect type ${row.OTDEffectType} ${v} (value type ${row.ValueType}${tags ? `; from ${tags}` : ""})`;
    }
    case "OnGiveDamageEffect": {
      // OGD handlers FUN_00af2370 (type 1: +) / FUN_00af23b0 (type 2: −); ValueType 2 flat, else %
      const unit = row.ValueType === 2 ? "" : "%";
      const on = tags ? ` (${tags})` : "";
      if (row.OGDEffectType === 1) return `damage dealt${on} +${v}${unit}`;
      if (row.OGDEffectType === 2) return `damage dealt${on} −${v}${unit}`;
      return `when dealing damage: effect type ${row.OGDEffectType} ${v} (value type ${row.ValueType}${tags ? `; ${tags}` : ""})`;
    }
    case "ImmunityEffect": {
      // value 0: immune to every such change (「攻撃上昇効果無効」), else to changes up to the value
      const val = Number(row.ImmunityValue ?? 0);
      const code = Number(row.StatusModifierID ?? 0);
      const op = Number(row.ConditionOperator ?? 0);
      let what = modifierText(code, val);
      if (!val) {
        // the blocked kind of change, read off the modifier worded with a value of 1: its sign or multiplier
        // gives the direction (ExpressionType add / sub), "%" / flat / "×" its ValueType, "set to" a set
        const probe = modifierText(code, 1).replace(/, (?:doesn't )?stacks?\b.*$/, "");
        const sgn = /^(.*?) ([+−])1(%?)$/.exec(probe);
        const mul = /^(.*?) ×([\d.]+)$/.exec(probe);
        const set = /^(.*?) set to 1%?$/.exec(probe);
        if (sgn) what = `${sgn[1]} ${sgn[2] === "+" ? "increases" : "decreases"} (${sgn[3] ? "%" : "flat"})`;
        else if (mul) what = `${mul[1]} ${Number(mul[2]) >= 1 ? "increases" : "decreases"} (×)`;
        else if (set) {
          // ImmunityEffect 1 / 22 (exe comparator FUN_00af9c20: 5 <, 1 ==) on "move speed set to v": the game's
          // texts name them 後退 (pushed back = a negative speed; 「後退効果を無効」, 7001 on 792 enemies) and
          // 移動速度変更 / 停止 (set to 0; 金覆輪形兜 「後退と移動速度変更効果を受けない(低下は有効)」 = 7001 + 8023)
          if (/^Move speed$/.test(set[1]) && op === 5) return "immune to knockback (後退)";
          if (/^Move speed$/.test(set[1]) && op === 1) return "can't be stopped (immune to move speed being set to 0)";
          what = `${set[1]} being set to a fixed value`;
        }
      }
      what = what.replace(/, (?:doesn't )?stacks?$/, "");
      what = what.replace(/(?<! being) set to /, " being set to ");
      // 「再び攻撃対象になる」 blocked: the unit can't be made targetable / blockable again
      const again = /^can be (targeted|blocked) again$/.exec(what);
      if (again) return `can't be made ${again[1] === "targeted" ? "targetable" : "blockable"} again`;
      // move speed set to 0 = being stopped in place
      if (what === "Move speed being set to 0" || what.startsWith("can't move")) return "can't be stopped (immune to move speed being set to 0)";
      // a condition with threshold 0 restricts nothing the texts mention (「移動速度低下を無効」); others kept raw
      const cv = Number(row.ConditionValue ?? 0);
      const opSym = OP_SYMBOL[Number(row.ConditionOperator)] ?? `op${row.ConditionOperator}`;
      return `immune to ${what}` + (row.ConditionOperator && cv ? ` (only while the value is ${opSym} ${cv})` : "");
    }
  }
  return `${table} ${v}`;
}

// Condition operators, from the exe's comparator registry (FUN_00af9c20; constructors FUN_00b64740..
// 00b64860 store the code, vtable slot 2 compares value with threshold): 0 never, 1 ==, 2 !=, 3 >, 4 >=,
// 5 <, 6 <=. (1, 4 and 6 had been named from texts before; the exe agrees.)
export const OP_SYMBOL: Record<number, string> = { 0: "never", 1: "=", 2: "≠", 3: ">", 4: "≥", 5: "<", 6: "≤" };

// Crowd-control types the guide texts don't name, named by the texts of every row that inflicts them:
//   7  「耐久が減少し続ける状態」 (美人薄命, 大海の菊, 此岸の刈刃: HP keeps dropping)
//   8  「希望」 (希望の象徴: 「状態異常にならず、大破しない「希望」状態」)
//   10 「沈黙」 (日輪雲前立形兜, 酒井忠次: 「沈黙は計略使用封じ、再使用時間停止」)
const CC_TEXT: Record<number, string> = { 7: "constant HP loss (耐久減少)", 8: "Hope (希望)", 10: "Silence (沈黙)" };

// Statuses no exe evidence names, named by their rows' texts: 108 = redeploy time extension
// (真・佐竹義重[爆焔] 「再配置時間延長効果を与える」; deliberations 1542/1561/1600 「再配置時間を(大幅)延長」)
const STATUS_TEXT: Record<number, string> = { 108: "Redeploy time extension (再配置時間延長)" };
/** Undecoded statuses: what the data does show, after the raw code. */
const STATUS_NOTE: Record<number, string> = {
  // all 22 rows sit in movement abilities, next to their move rows and move Ki cut; no reader found in the exe
  402: " (always set by movement abilities; its effect isn't traced)",
};

/** "for 20s", or "for the rest of the battle" for the 999999.999 s the data uses as forever. */
// 999999.999 s and 999.999 s are both the data's "forever" (the 999.999 s ones are 撤退大破まで永続 effects)
const forTime = (ms: number) => (ms >= 999999 ? "for the rest of the battle" : `for ${fmt(ms / 1000)}s`);

/** An on/off state as a condition: "while it can't be targeted", "against enemies that have damage immunity". */
function stateCondition(stat: string, own: boolean): string {
  const s = stat.charAt(0).toLowerCase() + stat.slice(1);
  const verb = /^(can't|cannot|can |is )/.test(s);
  return own ? (verb ? `while it ${s}` : `while it has ${s}`) : (verb ? `against enemies that ${s}` : `against enemies that have ${s}`);
}

// UnitEffect types that mirror an AbilityType trigger (see unitEffect in describeRow)
// 13 = 敵撃破時 (「敵撃破時、攻撃後の隙が5%ずつ短縮」, 「敵を倒す度に攻撃が40上昇」), 16 = 足止めした敵
// (「足止めした敵の攻撃が40%低下」, 10 stratagems), 14 = 特殊攻撃 (AbilityType 14's own name)
const UNIT_EFFECT_TRIGGER: Record<number, string> = {
  2: "on hit", 11: "each attack it makes", 12: "each time it is attacked", 13: "each enemy it defeats",
  14: "with its special attack", 15: "while blocking (足止め時)", 16: "on the enemies it blocks", 17: "while blocked (足止め時)", 19: "every second",
};

// UnitEffect.UnitEffectType -> the table its ActualEffectID is always found in
// Type 8 ids are OnGiveDamageEffect rows: their texts give the OGD row's amount and direction
// (5001 -> OGD 11 type 1, v 50 = 与ダメージ1.5倍; 5002 -> OGD 13 type 2, v 60 = 与ダメージ60%低下).
// Type 22 ids are AttackBonusStatusEffect rows (209 of 209; see attackBonus in describeRow).
const UNIT_EFFECT_TABLE: Record<number, string> = {
  3: "OnTakeDamageEffect",
  7: "ImmunityEffect",
  8: "OnGiveDamageEffect",
  9: "DealDamageEffect",
};

// Ability condition kinds (AbilityTypeDetail of types 1, 2, 10-19, 23): FUN_00548d20 turns EffectValue v
// into the amount from counters FUN_0054a110 keeps; d = AbilityEffectDetail. "×count" kinds are capped
// at LimitValue. Counters: 2 = units in range whose side is in the hostile-side list (FUN_00551bd0),
// 6 = castle girls in range other than self, 7 = same-side non-building units in range (FUN_00551c00),
// 5 = the unit's own counter +0x88c0, 9 = stage from FUN_004fab60 (rows 1..9 under one head),
// 10 = units in range by Tokusei id d, 11/12 = BlockCount (status 303), 14 = counter +0x7c,
// 17/18 = the unit's own ambush (伏兵) map. Kinds with no rows in the data stay unworded.
const per = (what: string, d: number) => (d > 1 ? `per ${d} ${what}` : `per ${what}`);
const CONDITION: Record<number, (d: number, trait: (id: number) => string) => string> = {
  2: () => "per enemy in range",
  5: (d) => (d > 1 ? `per ${d} knockouts (大破) it has taken` : "per knockout (大破) it has taken"),
  6: () => "per other castle girl in range",
  7: () => "per ally in range",
  9: (d) => `at giantification stage ${d}`,
  10: (d, trait) => { const t = trait(d); return / enemies$/.test(t) ? `per ${t.replace(/ enemies$/, "")} enemy in range` : `per ${t} unit in range`; },
  11: (d) => `while blocking ≥ ${d}`,
  12: (d) => `while blocking ≤ ${d}`,
  14: (d) => (d > 1 ? `per ${d} knockouts (大破) in the formation` : "per knockout (大破) in the formation"),
  17: (d) => per("own ambush unit (伏兵) deployed", d),
  18: (d) => per("own ambush unit (伏兵) deployed", d),
};

// Class abilities (AbilityType 6): FUN_00af82e0 -> registry FUN_0056d460, detail N -> handler object
// 0xd437e0 - 8N (vtable 0xc641d0 + 0x10(N-1); slot 2 applies, slot 3 removes). v = EffectValue,
// d = AbilityEffectDetail. Movement handlers set one bit of the unit flag word +0x88ac, the move
// mode +0x88d0 = d, and FUN_00511340(v) the move speed (100 airships, 1500 "高速", 99999 teleport).
// FUN_004afcd0 gates tiles per bit: bit 0 -> tiles {4, 1}, bit 1 -> {5, 1}, bit 2 -> {4, 5, 1},
// bit 3 -> tile 9 only, bit 4 -> all but 10. Tile 9 = 水上 (AbilityLocationType 9), 4 = 近接マス
// (bit 0's only users carry 近接武器種 weapons: 戦棍, 刀), 5 = 遠隔マス; bit 2 = "遠近マス移動可能".
const moveSpeed = (v: number) => (v >= 99999 ? "instant (teleport)" : String(v));
// Motion slots (FUN_004305c0 keys): 1 attack, 2 stand, 3 walk. Move mode (+0x88d0, FUN_005124b0): 3/4/7 move
// with the walk slot (FUN_004fc130), 2/6/9 with the stand slot (FUN_004fc0a0); mode 4 takes 歩き2 and mode 9
// 立ち2 when the weapon has that flag (Weapon.atb bytes +0x9d / +0x9c via FUN_0057daa0 / FUN_0057da20).
const MOVE_MODE: Record<number, string> = {
  2: "moves in its stand pose", 3: "walks", 4: "walks with its second walk motion (歩き2)", 6: "moves in its stand pose",
  7: "walks", 9: "moves in its second stand pose (立ち2)",
};
const moveMode = (d: number) => (d ? `, ${MOVE_MODE[d] ?? `move mode ${d}`}` : "");
/** An attack motion's shots (effects.json motion_shots: [damage %, area, MissileID]) as runs of equal shots,
 *  each shot hitting 1 + its missile's DamageRepeatNum times (MissileID 0 = the attacker's own `missile`). Shots
 *  that deal no damage are not hits. */
export function motionHits(defs: EffectDefs, id: number, missile = 0): { hits: number; text: string } | null {
  const shots = defs.motion_shots?.[id];
  if (!shots) return null;
  const runs: { n: number; r: number; a: number; h: number }[] = [];
  let hits = 0;
  for (const [r, a, m] of shots) {
    if (defs.missile_no_damage?.includes(m || missile)) continue;
    const h = 1 + (defs.missile_repeat?.[m || missile]?.[0] ?? 0);
    hits += h;
    const last = runs[runs.length - 1];
    if (last && last.r === r && last.a === a && last.h === h) last.n += 1; else runs.push({ n: 1, r, a, h });
  }
  if (!hits) return null;
  const run = ({ n, r, a, h }: { n: number; r: number; a: number; h: number }) => {
    const k = n * h;
    return `${k} hit${k > 1 ? "s" : ""}${r !== 100 ? ` at ×${r / 100}` : ""}${a ? ` + splash ${a} around the target` : ""}`;
  };
  return { hits, text: `attack motion #${id}: ${runs.map(run).join(", then ")} per attack` };
}

/** Attack strategies a skill switches to for continuous healing: the motion's shots are pulses, not hits. 103 (all enemies
 *  in range) is not one: 銀箔押一ノ谷形兜 #7715 「射程内の全ての敵に4連続攻撃」 is 4 shots. */
const AURA_STRATEGIES = new Set([104, 106]);

/** How the shots of a stratagem's attack motion read for this castle girl: hits, hits or heals (a healing weapon),
 *  or an aura's pulses (the transformed [学園]墨俣一夜城 「攻撃を行わず…継続回復」: class ability 6/3 = 106). */
export function shotKind(u: { weapon_heal?: boolean | null; weapon_aura?: boolean; transform_into?: { weapon_aura?: boolean; ability?: { effects?: RawRow[] } | null } | null }): ShotKind {
  const tw = u.transform_into;
  const aura = u.weapon_aura || tw?.weapon_aura
    || tw?.ability?.effects?.some((r) => Number(r.AbilityType) === 6 && Number(r.AbilityTypeDetail) === 3 && AURA_STRATEGIES.has(Number(r.EffectValue)));
  return aura ? "aura" : u.weapon_heal ? "heal" : "hit";
}
export type ShotKind = "hit" | "heal" | "aura";
/** A motion's sentence for shots that may heal: "3 hits or heals per attack". */
const shotText = (text: string, shots?: ShotKind) =>
  shots === "heal" ? text.replace(/\bhits?\b/g, "$& or heal").replace(/hits or heal\b/g, "hits or heals") : text;

/** The context of a SpecialAttack row: whether its shots heal, as its text says (「3連続で回復を行い」, not 「回復を行わず」);
 *  no table marks heal shots. */
export function specialAttackContext(sa: { ability?: { description?: string } | null }): RowContext {
  return { shots: /回復を行(?!わ)/.test(sa.ability?.description ?? "") ? "heal" : "hit" };
}

/** The direct-hit bonus her special attack already has: its own rows, else an always-on one of hers; 0 when neither
 *  has any. Rows for max giantification only are left out: the raised value is the same upgrade listed twice. */
export function specialAttackBonus(sa: { ability?: { effects?: RawRow[] } | null } | null | undefined, ...always: ({ effects?: RawRow[] } | null | undefined)[]): number | undefined {
  if (!sa) return undefined;
  const of = (rows: RawRow[] | undefined) => (rows ?? []).filter((r) => r.StatusModifierType === 91 && !r.GrowUpLimitOnly).map((r) => Number(r.EffectValue) || 0);
  const own = of(sa.ability?.effects);
  return Math.max(...(own.length ? own : always.flatMap((a) => of(a?.effects))), 0);
}

// what only moves or draws a field's missile: two rows that differ in nothing else are the same hit again
const FIELD_LOOKS = new Set(["PatternID", "DotRate", "Speed", "XOffset", "YOffset", "MaxHeight", "HitEffect", "DamageDelayMillis"]);

/** The missile rows of a stratagem's field (its own and the continuation rows), equal ones merged with their count:
 *  「術ダメージを3連続で与える」 is three equal rows (#507), a missile that repeats (#342), or rows that differ (#602). */
export function fieldShots(field: FieldLink): FieldLink[] {
  const out = new Map<string, FieldLink>();
  for (const m of [{ ...field, more: undefined }, ...(field.more ?? []).filter((x) => !x.effect)]) {
    // Param1 = the missile, Param4 = the wait before it
    const key = JSON.stringify([Object.entries(m.field).filter(([k]) => k !== "Param1" && k !== "Param4"),
      Object.entries(m.missile).filter(([k]) => !FIELD_LOOKS.has(k))]);
    const same = out.get(key);
    if (same) same.times = (same.times ?? 1) + 1;
    else out.set(key, { field_id: field.field_id, field: m.field, missile: m.missile });
  }
  return [...out.values()];
}

/** How often a stratagem's field damages: the N of its text's 「N連続」 / 「N回」 (12 of 12 that give one). */
export function fieldHits(field: FieldLink): number {
  return fieldShots(field).reduce((n, x) => n + (Number(x.field.FieldEffectType) === 1 && Number(x.field.Param3) > 0
    ? (x.times ?? 1) * (1 + (Number(x.missile.DamageRepeatNum) || 0)) : 0), 0);
}

/** Hits per attack of an ambush unit: its weapon's motion, else its own motion's shots; each shot hits
 *  1 + its missile's repeats. 1 when nothing says more. */
export function tokenHits(defs: EffectDefs, card: { weapon_motions?: number[] | null; attack_shots?: number | null; class?: object | null } | undefined): number {
  const missile = Number((card?.class as RawRow | null | undefined)?.MissileID) || 0;
  const m = card?.weapon_motions?.[0];
  if (m) return motionHits(defs, m, missile)?.hits ?? 1;
  return (card?.attack_shots ?? 1) * (1 + (defs.missile_repeat?.[missile]?.[0] ?? 0));
}

const CLASS_ABILITY: Record<number, (v: number, d: number) => string> = {
  // the registry FUN_0056d460 holds details 1-23 only: a detail-0 row matches no handler
  0: (v) => `no effect (class-ability detail 0 has no handler; value ${v})`,
  // FUN_0056c3c0 -> weapon attack strategy; values are the AttackStrategyID (攻撃方法) set: 101-106, 1101
  3: (v) => `attack method (攻撃方法) → #${v}`,
  // FUN_00507960 -> visitor slot 0x58; values are BattleCharaTextureInfo ids ("…クラス特技モーション")
  6: (v) => `battle motion set → #${v} (its attack animation sets the hit count)`,
  // bit 3 of +0x88ac (FUN_00511250)
  9: (v, d) => `can move on water tiles (水上), move speed ${moveSpeed(v)}${moveMode(d)}`,
  // bit 4 (FUN_00511190)
  12: (v, d) => `can move on all tiles, move speed ${moveSpeed(v)}${moveMode(d)}`,
  // FUN_0050fa90 -> command (1, v, d) skipped for unit kinds 1/5/6/7/8; every v in the data is an AbilityID
  // (2102 気還元率上昇【全城娘】・弐 on 陣貝クラス特技, 99165 雷槍斉射, ...); d = 1 or 2 (meaning not traced)
  7: (v, d) => `activates ability #${v}${d ? ` (mode ${d})` : ""}`,
  // the ability named 戦車搭乗ボイス再生用 ("for playing the tank-boarding voice") is a single 6/8 row
  8: (v, d) => `plays voice (ボイス再生) #${v}${d ? ` (mode ${d})` : ""}`,
  // FUN_0056c560: stand-motion slot 2 from motion variant v; v 9 = 立ち2 when the weapon has 立ち2モーションフラグ
  10: (v) => `stand motion → variant ${v}${v === 9 ? " (立ち2 / stand2)" : ""}`,
  // FUN_0056c330: attack-motion slot 1 from variant v; v 8 = 攻撃2 when the weapon has 攻撃2モーションフラグ
  11: (v) => `attack motion → variant ${v}${v === 8 ? " (攻撃2 / attack2)" : ""}`,
  // bit 12 (FUN_00511480), tested with bit 3 by the placement checks FUN_00559d80 / FUN_00579d50
  13: () => "can be deployed on boat tiles (舟マス配置可能)",
  // FUN_00512fa0 -> FUN_00517960 runs a one-off command. Every owner has a twin card (Card.DependenceCardId,
  // CardType 15); value 6935 is [お月見]松本城's twin, 1 = the card's own twin; 腐川冬子 (twin 9054
  // ジェノサイダー翔) says 「ジェノサイダー翔」になり
  5: (v) => (v > 1 ? `turns into its alternate form (card #${v})` : "turns into its alternate form (its twin card)"),
  // FUN_0050fbd0 / FUN_0050fd20: attaches effect id v to the unit's sprite
  14: (v) => `visual effect #${v}`,
  15: (v) => `visual effect #${v}`,
  // bit 0 (FUN_005111f0)
  16: (v, d) => `can move on melee tiles (近接マス), move speed ${moveSpeed(v)}${moveMode(d)}`,
  // bit 1 (FUN_00511220)
  17: (v, d) => `can move on ranged tiles (遠隔マス), move speed ${moveSpeed(v)}${moveMode(d)}`,
  // bit 2 (FUN_005111c0)
  18: (v, d) => `can move on melee and ranged tiles (遠近マス), move speed ${moveSpeed(v)}${moveMode(d)}`,
  // +0x8918 / +0x891c / +0x8920; values n+1 / n / n+2 follow MovingAttack's 移動中 / 移動前 / 移動後 ids
  19: (v) => `walking motion (移動中モーション) → #${v}`,
  20: (v) => `walk-start motion (移動前モーション) → #${v}`,
  21: (v) => `walk-end motion (移動後モーション) → #${v}`,
  // its only owners (3047 [月狼]月山富田城, 3151 ゲヘナ, both ranged classes) say 近接マス配置可能
  22: () => "can also be placed on melee tiles (近接マス配置可能)",
};

// EnchantTargetSet (発動対象) codes -> the ability target registry code with the same meaning. Fitted to
// every set's own "(…が対象)" text: 100/200 = 近接/遠隔城娘 (ability 12/13); 101-113 = melee weapons in
// ability 301-313 order (111 = 軍船: "軍船と大砲城娘が対象"); 201-211 = ranged weapons in ability 400-410
// order (202 = 石弓, 204 = 大砲); 401-414 = regions (set 601 skips 412/413 = "海外・その他以外");
// 1100-1106 = ★1-★7 (set 504 = 1100-1103 = "元が★4以下"); 2, 31 and 8xx are the ability codes.
// TargetTypes with no ability-registry twin, named by their stratagems' 「(…が対象)」 texts (strict
// majority): 51 殿/城娘/伏兵/蔵 (11 of 12), 52 城娘/伏兵/蔵 (3 of 3), 53 殿/城娘/伏兵 (8 of 13)
const ENCHANT_TEXT_TARGETS: Record<number, string> = {
  51: "the lord, castle girls, ambush units or storehouses (殿/城娘/伏兵/蔵)",
  52: "castle girls, ambush units or storehouses (城娘/伏兵/蔵)",
  53: "the lord, castle girls or ambush units (殿/城娘/伏兵)",
};

/** Who a stratagem's TargetType / TargetSet admits, in English (undefined: anyone, or not named). */
export function enchantTargetName(defs: EffectDefs, row: RawRow, field: boolean): string | undefined {
  const en = (code: number) => {
    const jp = targetJp(defs, enchantTarget(code));
    return jp ? (JP_EN[jp] ?? tagEN(jp) ?? jp) : undefined;
  };
  const ts = Number(row.TargetSet) || 0;
  if (ts) {
    const names = (defs.target_sets?.[ts] ?? []).map((t) => (t === 2 ? "self" : en(t) ?? `target type ${t}`));
    // "A, B or C": a unit counts if it is any of them
    return names.length ? names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}` : names[0] : undefined;
  }
  const tt = Number(row.TargetType) || 0;
  // 6: 「対象の特技が発動 … (最大化城娘は対象外)」 4 of 4 (the ability code 6 is 敵: not this registry)
  if (tt === 6) return "castle girls not at max giantification (最大化城娘は対象外)";
  // inside a field, 1 and 54 are 「範囲内の城娘」 (41 of 44, 2 of 2); outside one, 1 has no text: anyone
  if (field && (tt === 1 || tt === 54)) return "castle girls";
  if (tt === 1 || tt === 2 || tt === 3) return undefined;
  return ENCHANT_TEXT_TARGETS[tt] ?? en(tt);
}

// LocationEffect.TargetType, from its stratagems' texts: 5 「未配置の近接マスまたは遠隔マスが対象」 (240, 8392),
// 6 「未配置の水上マス以外が対象」 (8434; 8189 doesn't say), 2 「近接配置マス」 (97014)
const LOCATION_TARGETS: Record<number, string> = {
  2: "melee placement spots (近接配置マス)",
  5: "empty melee or ranged spots (未配置の近接マスまたは遠隔マス)",
  6: "any empty spot except water spots (未配置の水上マス以外)",
};

/** Context for a stratagem's rows: whether "the target" is its user and whether its field covers an area. */
export function stratagemContext(defs: EffectDefs, s: { effect?: { row: RawRow }; field?: { field: RawRow } }, shots: ShotKind = "hit"): RowContext {
  const row = s.effect?.row;
  // FieldEffectType 3: the stratagem's effects land on every unit in its area that its TargetType admits
  const fieldArea = Number(s.field?.field.FieldEffectType) === 3;
  const who = row && fieldArea ? enchantTargetName(defs, row, true) : undefined;
  return {
    shots,
    // TargetType 2 = 自分のみ, unless a TargetSet widens it (set 1 = [2, 100]: 「自身と近接城娘が対象」)
    selfOnly: !!row && defs.labels[`etarget:${row.TargetType}`]?.jp === "自分のみ" && !row.TargetSet,
    fieldArea,
    areaWho: who ? `${cap(who)} in the area` : undefined,
  };
}

function enchantTarget(t: number): number {
  if (t === 100) return 12;
  if (t === 200) return 13;
  if (t > 100 && t < 200) return t + 200;
  if (t > 200 && t < 300) return t + 199;
  if (t > 400 && t < 500) return t + 200;
  if (t >= 1100 && t < 1110) return t + 4000;
  return t;
}

// what one trigger of a growing (kind 3) row is, per AbilityType: the event each handler re-applies on
// (2 攻撃した敵, 11 攻撃する度に, 12 攻撃を受ける度に, 13 敵を撃破する度に)
const STEP_NOUN: Record<number, [string, string]> = {
  2: ["hit", "hits"], 11: ["attack", "attacks"], 12: ["time it is attacked", "times it is attacked"], 13: ["kill", "kills"],
};

const fmt = (n: number) => String(Math.round(n * 1000) / 1000);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Ability.atb continuation rows (AbilityID 0) carry AbilityType 0: they belong to the row above and run
// under its AbilityType/AbilityTypeDetail (e.g. kind 9 rows 1..9 under one head row, one per giant stage)
// A row with its own AbilityType but no AbilityTargetType / AbilityAreaType continues the clause above
// it too: 「射程内の敵の攻撃が50、防御が20、射程と攻撃速度と与ダメージが5%低下」 is one targeted row
// followed by four untargeted ones (51 such rows; each one's text gives the subject of the row above).
/** For each row of one ability, the row(s) it continues (undefined when it needs nothing): the head
 *  row's AbilityType/AbilityTypeDetail, and the last targeted row's target/area. */
export function rowBases(rows: RawRow[]): (RawRow | undefined)[] {
  let head: RawRow | undefined;
  let aim: RawRow | undefined;
  return rows.map((r) => {
    const targeted = !!(r.AbilityTargetType || r.AbilityAreaType);
    let base: RawRow | undefined;
    if (r.AbilityType) head = r;
    else if (head) base = { ...head };
    if (!targeted && aim) {
      base = { ...(base ?? {}), AbilityTargetType: aim.AbilityTargetType ?? 0, AbilityAreaType: aim.AbilityAreaType ?? 0 };
    }
    if (targeted) aim = r;
    return base;
  });
}

/** Where a row sits: selfOnly = a stratagem whose EnchantEffect.TargetType is 自分のみ (its target is its user). */
export interface RowContext {
  selfOnly?: boolean;
  /** an enemy's ability (EnemyAbility): side-relative targets read from the enemy's side */
  enemyOwner?: boolean;
  /** a stratagem whose field (FieldEffectType 3) applies its EnchantEffect to every unit in an area */
  fieldArea?: boolean;
  /** who in that area gets it ("Cannon castle girls in the area"), from the stratagem's TargetType */
  areaWho?: string;
  /** the direct-hit bonus her special attack already has, 0 = none (specialAttackBonus) */
  specialBonus?: number;
  /** what the shots of a stratagem's or special attack's attack motion are (shotKind, specialAttackContext) */
  shots?: ShotKind;
}

// Side-relative target codes as enemy abilities use them, named by their own texts (strict majority):
// 3 = 敵軍ユニット (the enemy army, the owner's side: 117 of 144 texts), 4 = 殿側ユニット (the player's
// side: 45 of 85). Code 3 never appears on a castle girl; the other codes keep their usual words.
// 14 = 城娘 (28 of the 34 enemy abilities that use it say 城娘)
// EnchantEffectSet.EffectAreaType codes the mined labels miss, named by every row's stratagem text:
//   2 = 対象の射程内 (「対象の射程内の敵の被ダメージが25%上昇」, 「対象の射程内の城娘の攻撃速度が2倍」: every set row with
//   area 2 reads 「(対象の)射程内」, 60+ stratagems)
const SET_AREA_TEXT: Record<number, string> = { 2: "対象の射程内" };
// FieldEffect.EffectArea (radius) -> the stratagem texts' 「範囲:…」 word (282 of 285 fields agree: 90 小, 150 中, 200 大,
// 300 特大, 400 超特大, 500 極大)
const FIELD_SIZE: Record<number, string> = { 90: "小", 150: "中", 200: "大", 300: "特大", 400: "超特大", 500: "極大" };
const ENEMY_OWNER_TARGET: Record<number, string> = { 3: "enemy army units (敵軍ユニット)", 4: "castle girl side units (殿側ユニット)", 14: "castle girls (城娘)" };

export function describeRow(r0: RawRow, kind: RowKind, defs: EffectDefs, link?: FieldLink, base?: RawRow, ctx: RowContext = {}): Sentence {
  if (defs.weapon_types) WEAPON_NAMES = defs.weapon_types as unknown as Record<number, string>;
  const used = new Set<string>();
  // a continuation row takes its type/kind from the head row, and target/area too when it has none
  const r: RawRow = { ...r0 };
  if (base) {
    if (!r0.AbilityType && base.AbilityType) {
      r.AbilityType = base.AbilityType;
      if (base.AbilityTypeDetail) r.AbilityTypeDetail = base.AbilityTypeDetail;
    }
    if (!r0.AbilityTargetType && !r0.AbilityAreaType) {
      if (base.AbilityTargetType) r.AbilityTargetType = base.AbilityTargetType;
      if (base.AbilityAreaType) r.AbilityAreaType = base.AbilityAreaType;
    }
  }
  const num = (k: string) => { used.add(k); return typeof r[k] === "number" ? (r[k] as number) : 0; };
  const evidence: string[] = [];
  const facts: BuffFact[] = [];
  const lineWho: Sentence["lineWho"] = [];
  // the last stat change modifier() worded; take() files it under the sentence about to be pushed
  let last: Omit<BuffFact, "who" | "side" | "line"> | null = null;
  // unit of the row's amount, for its LimitValue cap (same scale as EffectValue, FUN_00ae8700)
  let limitFmt = (lim: number): string => `${lim}`;
  const take = (who: string, side: "ally" | "enemy", note = "") => {
    // a change can carry its own condition (attack bonus: "while own ATK ≥ 10000"); it leads the note
    const n = [last?.note, note.replace(/^, /, "")].filter(Boolean).join(", ");
    lineWho[text.length] = { who, side };
    if (last) facts.push({ ...last, who, side, line: text.length, ...(rowMax ? { max: rowMax } : {}), ...(n ? { note: n } : { note: undefined }) });
    last = null;
  };
  // a sentence that words several changes (a missile's modifiers, a field effect's parts): each one is
  // stashed with its own duration, then all are filed under that sentence
  const bag: Omit<BuffFact, "who" | "side" | "line">[] = [];
  const stash = (note = "") => {
    if (last) bag.push({ ...last, ...(last.note || note ? { note: [last.note, note].filter(Boolean).join(", ") } : {}) });
    last = null;
  };
  const fileBag = (who: string, side: "ally" | "enemy", note = "") => {
    lineWho[text.length] = { who, side };
    for (const b of bag) {
      const n = [b.note, note.replace(/^, /, "")].filter(Boolean).join(", ");
      facts.push({ ...b, who, side, line: text.length, ...(n ? { note: n } : { note: undefined }) });
    }
    bag.length = 0;
  };
  const damageFact = (which: "dealt" | "taken", dir: "+" | "-", unit: string, v: number, only = "") => {
    // a change limited to some attacks ("from magic") ranks as its own kind: "dmg:taken~magic"
    last = { key: `dmg:${which}${only ? `~${only}` : ""}`, dir, unit, v };
  };
  /** A change worded only by a mined label (effect / ability type codes): ranked under that label. */
  const labelFact = (key: string, v: number) => {
    const l = defs.labels[key];
    last = l ? { key, dir: l.dir ?? "+", unit: l.unit === "%" ? "%" : l.unit === "秒" ? "s" : l.unit === "倍" ? "×" : "",
      v: l.unit === "秒" && l.form === "milli" ? v / 1000
        : l.unit === "倍" ? (l.form === "mul" ? v / 100 : l.dir === "-" ? 1 - v / 100 : 1 + v / 100) : v } : null;
  };

  /** English for a mined code, or the raw code when there is no label. */
  const word = (key: string, fallback: string): string => {
    const l = defs.labels[key];
    if (!l) return fallback;
    if (l.src !== "exe" && l.src !== "item") evidence.push(`${key} = 「${l.jp}」 (${l.n}/${l.of} clauses${l.ex[0] ? `, e.g. ${l.ex[0]}` : ""})`);
    return JP_EN[l.jp] ?? tagEN(l.jp) ?? l.jp;
  };

  /** Amount printed the way the game's descriptions print this code. */
  const amountFor = (key: string, v: number): string => {
    const l = defs.labels[key];
    const sign = l?.dir === "-" ? "−" : l?.dir === "+" ? "+" : "";
    if (l?.unit === "倍" && l.form === "add") return `×${fmt(1 + v / 100)}`;
    if (l?.unit === "倍" && l.form === "mul") return `×${fmt(v / 100)}`;
    if (l?.unit === "%") return `${sign}${v}%`;
    if (l?.unit === "秒") return `${sign}${l.form === "milli" ? fmt(v / 1000) : v}s`;
    return `${sign}${v}`;
  };

  /** "ATK +20%, doesn't stack" from a StatusModifierType code. */
  const modifier = (code: number, v: number): string => {
    last = null;
    const d = defs.smt[code];
    if (!d) return `modifier ${code} ${v}`;
    const [status, expr, vt, ref, refSender] = d;
    if (status === 201) {
      // StatusType 201 holds bit flags in the value; bits are named only where their texts agree
      const names: string[] = [];
      for (let b = 1; b <= v; b <<= 1) if (v & b) names.push(defs.labels[`flag:${b}`] ? word(`flag:${b}`, "") : `flag ${b}`);
      return `${expr === 4 ? "attacks gain" : expr === 5 ? "attacks lose" : expr === 3 ? "attack properties set to" : `attack properties (expr ${expr})`}: ${names.join(", ")}`;
    }
    // 318: a one-time "won't fall" timer in ms. Every row's text agrees: 10000 = 「1度だけ大破せず、10秒間耐久が
    // 0にならない」, 25000 = 「一度だけ25秒間大破しない」, 3000/1000/5000 = 3/1/5秒, +3000 = 「大破しない秒数が3秒増加」
    if (status === 318) {
      return expr === 3 ? `once, can't be knocked out: HP can't drop to 0 for ${fmt(v / 1000)}s`
        : `that "can't be knocked out" time ${expr === 2 ? "−" : "+"}${fmt(v / 1000)}s`;
    }
    const stat = word(`status:${status}`, STATUS_TEXT[status] ?? `stat ${status}`);
    // names like "Stratagem Ki cost %" read "Stratagem Ki cost +100%": the amount carries the %
    const statName = stat.replace(/ %$/, "");
    // 221 攻撃しない is a state (its texts: 「攻撃をしない」); set to 1 = it doesn't attack
    if (status === 221 && expr === 3) return v > 0 ? stat : `${stat} removed`;
    // value kinds the exe defines: on/off states and bitmasks (data/status_types_exe.json)
    const kind = defs.labels[`statuskind:${status}`]?.jp;
    // a flag the exe registers but never reads (data/status_types_exe.json kinds proof): said so, not named
    const unread = defs.labels[`statuskind:${status}`]?.ex[0]?.includes("No reader") ? " (the game client never reads it)" : "";
    // on/off states read as the state itself: "Can't be targeted", "… removed"
    const off = /^Can't /.test(stat) ? `can ${stat.slice(6)} again` : `${stat} removed`;
    if (kind === "bool") return (expr === 3 ? (v > 0 ? stat : off) : `${stat} ${expr === 2 ? "−" : "+"}${v}`) + unread;
    if (kind === "bitmask") {
      // bits that the exe maps to crowd-control (状態異常) types (FUN_00acea70)
      const types: string[] = [];
      let rest = v;
      for (let b = 1; b <= v; b <<= 1) {
        const l = defs.labels[`ccbit:${b}`];
        if (v & b && l) { types.push(l.jp); rest &= ~b; }
      }
      // status 319: bits are Weather.atb ids (bit = 1 << (id-1))
      const weathers: string[] = [];
      let wrest = v;
      for (let b = 1; b <= v; b <<= 1) {
        const l = defs.labels[`weatherbit:${b}`];
        if (v & b && l && status === 319) { weathers.push(JP_EN[l.jp] ?? l.jp); wrest &= ~b; }
      }
      // status 225: attack-attribute bits = EnemyWeakAttribute.atb column order (炎 2, 雷 16, ...)
      if (status === 225) {
        const attrs: string[] = [];
        for (let b = 1; b <= v; b <<= 1) if (v & b) attrs.push(defs.labels[`attrbit:${b}`] ? word(`attrbit:${b}`, "") : `bit ${b}`);
        return `${stat}${expr === 5 ? " removed" : expr === 3 ? " set to" : ""}: ${attrs.join(", ")}`;
      }
      if (status === 319 && v === 0xffff) return `${stat}: all weather`;
      if (weathers.length && !wrest) return `${stat}${expr === 5 ? " removed" : ""}: ${weathers.join(", ")}`;
      if (types.length && !rest) {
        // ExpressionType 4 = OR (gains), 5 = AND-NOT (loses), 3 = set (FUN_00ae7c20)
        const how = expr === 5 || expr === 2 ? "loses" : expr === 3 ? "set to" : "gains";
        const names = types.map((t) => (/^\d+$/.test(t) ? (CC_TEXT[Number(t)]?.replace(/ \(.*\)$/, "") ?? `ailment #${t}`) : JP_EN[t] ?? t)).join(", ");
        // 312/313 状態異常無効: "immune to Paralysis, Burn, …"
        if (status === 312 || status === 313) {
          return how === "gains" ? `immune to ${names}` : how === "loses" ? `no longer immune to ${names}` : `immune only to ${names}`;
        }
        return `${stat}: ${how} ${names}`;
      }
      return `${stat} ${expr === 3 ? "=" : expr === 5 || expr === 2 ? "clear" : "set"} bits 0x${v.toString(16)}`;
    }
    // how this code's descriptions word the change, when they agree (短縮 = down, 秒 = seconds, 1.2倍)
    const w = defs.labels[`smt:${code}`];
    // a negative value on an add/subtract modifier is the opposite change (Block "+-1" = −1)
    let dir = expr === 1 || expr === 2 ? (w?.dir ?? (expr === 1 ? "+" : "-")) : "";
    if (v < 0 && dir) { dir = dir === "+" ? "-" : "+"; v = -v; }
    const sign = dir === "+" ? "+" : dir === "-" ? "−" : "";
    // statuses that hold a percentage (防御を20%無視): their flat amounts print as % (statunit, mined)
    const pctStatus = vt === 1 && (defs.labels[`statunit:${status}`]?.unit === "%" || /%\s*(\(|$)/.test(defs.labels[`status:${status}`]?.jp ?? ""));
    // a × row's cap is on the same scale as its value (上限30% with ×1.01 steps = up to ×1.3)
    limitFmt = w?.unit === "倍" && w.form === "add" && dir !== "-" ? (lim) => `×${fmt(1 + lim / 100)}`
      : w?.unit === "倍" && w.form === "mul" ? (lim) => `×${fmt(lim / 100)}`
      : w?.unit === "秒" || w?.unit === "倍" ? (lim) => `${lim}`
      : vt === 2 || vt === 4 || pctStatus ? (lim) => `${lim}%` : (lim) => `${lim}`;
    // a negative move speed for a split second pushes the unit back (後退させる; e.g. −2000 for 0.1 s)
    if (status === 401 && expr === 3 && v < 0) return `knocked back (move speed −${-v})`;
    if (status === 401 && expr === 3 && v === 0) return "can't move (move speed 0)";
    // 104 is a time in ms (regen interval, FUN_0050e710)
    if (status === 104 && expr === 3) {
      last = { key: "status:104", dir: "=", unit: "s", v: v / 1000 };
      return `Regen interval set to ${fmt(v / 1000)}s`;
    }
    // statuses that hold an amount of change, not a level: ExpressionType 3 sets that amount, so the
    // texts say 軽減 / 短縮 (「大魔法消費気が10%軽減」, 「受けるダメージが50%軽減」), never "set to"
    if (expr === 3 && CUT_STATUS[status]) {
      last = { key: `status:${status}`, dir: "-", unit: "%", v };
      return `${CUT_STATUS[status]} −${v}%`;
    }
    // multipliers held in % (100 = ×1): 「飛行敵に対して攻撃が2.3倍」 = AntiAirBonus set to 230,
    // 「攻撃が飛行敵に半減されず」 = DamageVsFlying set to 100
    if (expr === 3 && MULT_STATUS.has(status)) {
      last = { key: `status:${status}`, dir: "+", unit: "×", v: v / 100, note: "set (override)" };
      return `${statName} ×${fmt(v / 100)}`;
    }
    // 10104 set (EffectType 1107, MissileEffect of 沈黙): 0 = 計略使用不可 (all 77 deliberation rows and the
    // Silence missiles), 600 = 「計略の使用可能までの時間が40％短縮」 (deliberation 1257) = ×v/1000
    if (expr === 3 && status === 10104) return v === 0 ? "can't use stratagems (計略使用不可)" : `${statName} ×${fmt(v / 1000)}`;
    if (expr === 3 && AMOUNT_STATUS.has(status)) {
      last = { key: `status:${status}`, dir: "+", unit: "%", v };
      return `${statName} ${v}%`;
    }
    let amount: string;
    // set from another status (ValueType 6, FUN_00ae7f10): 大薙刀僧兜 「自身の攻撃と防御が現在耐久の半分の値になる」 =
    // SMT 403 / 419 set ATK / DEF to 50% of status 102 (current HP)
    if (expr === 3 && vt === 6) amount = `set to ${v}% of ${refSender ? "the giver's " : ""}${word(`status:${ref}`, `stat ${ref}`)}`;
    else if (expr === 3) {
      amount = `set to ${v}${pctStatus ? "%" : ""}`;
      // a stat set to 0 is the whole stat gone (「防御が0になる」): ranked as −100%; other sets as their own kind
      // (only named statuses: an unnamed one such as 402, set by every movement ability, has no traced effect)
      if (defs.labels[`status:${status}`] || STATUS_TEXT[status]) {
        last = v === 0 ? { key: `status:${status}`, dir: "-", unit: "%", v: 100, note: "set to 0" }
          : { key: `status:${status}`, dir: "=", unit: vt === 2 || vt === 4 || pctStatus ? "%" : "", v };
      }
    }
    else if (w?.unit === "倍" && w.form === "add") amount = `×${fmt(dir === "-" ? 1 - v / 100 : 1 + v / 100)}`;
    else if (w?.unit === "倍" && w.form === "mul") amount = `×${fmt(v / 100)}`;
    else if (w?.unit === "秒") amount = `${sign}${w.form === "milli" ? fmt(v / 1000) : v}s`;
    // ValueType 1, 7 and 8 are flat (FUN_00ae7f10 returns the value itself for all three)
    else if (vt === 1 || vt === 7 || vt === 8) amount = `${sign}${v}${pctStatus ? "%" : ""}`;
    // 3 and 5 are the % kinds that stack (their texts: 「耐久が50％低下」 with ValueType 5)
    else if (vt === 2 || vt === 3 || vt === 4 || vt === 5) amount = `${sign}${v}%`;
    // ValueType 6 = v% of another status. A count status (505 special-attack stock: +StockValue each time
    // the gauge fills, FUN_00508050) reads as "+v/100 per stock": 50000 on 505 = +500 while 1 stock is held
    else if (vt === 6 && COUNT_STATUS[ref]) {
      amount = `${sign}${fmt(v / 100)} per ${COUNT_STATUS[ref]}`;
      if (dir) last = { key: `status:${status}`, dir: dir as "+" | "-", unit: "", v: v / 100, note: `per ${COUNT_STATUS[ref]}` };
    }
    else if (vt === 6) amount = `${sign}${v}% of ${refSender ? "the giver's " : ""}${word(`status:${ref}`, `stat ${ref}`)}`;
    else amount = `${sign}${v} (value type ${vt})`;
    const stack = vt === 1 && (expr === 1 || expr === 2) ? (FLAT_MAX_STATUS.has(status) ? "doesn't stack" : "stacks")
      : expr === 1 || expr === 2 ? STACKING[vt] : undefined;
    // only amounts the sentence states plainly (not "% of another stat" or an unnamed value type)
    // ValueType 6 (鼓舞: 「自身の攻撃の60%の値を加算」): a % of another status, ranked as its own kind
    if (dir && vt === 6 && !COUNT_STATUS[ref]) {
      last = { key: `status:${status}~${refSender ? "giver" : "own"}:${ref}`, dir: dir as "+" | "-", unit: "%", v };
    }
    if (dir && ((vt >= 1 && vt <= 5) || (w?.unit && vt !== 6))) {
      const unit = w?.unit === "倍" ? "×" : w?.unit === "秒" ? "s" : (vt >= 2 && vt <= 5) || pctStatus ? "%" : "";
      const val = w?.unit === "秒" && w.form === "milli" ? v / 1000
        : w?.unit === "倍" ? (w.form === "mul" ? v / 100 : dir === "-" ? 1 - v / 100 : 1 + v / 100) : v;
      last = { key: `status:${status}`, dir: dir as "+" | "-", unit, v: val, ...(stack ? { stack } : {}) };
    }
    return `${statName} ${amount}${stack ? `, ${stack}` : ""}${STATUS_NOTE[status] ?? ""}`;
  };

  /** 状態異常 name of a CrowdControlType (Gimmick guide links), else its number. */
  const ccName = (cc: number): string =>
    defs.labels[`cc:${cc}`] ? word(`cc:${cc}`, "") : CC_TEXT[cc] ?? `crowd control ${cc}`;

  /** A direct-hit bonus (status 212) keeps only its strongest value, so for the special attack it takes the place of the
   *  one that attack already has: damage × new / own. Every text agrees (200 over 100 「特殊攻撃ダメージが2倍」, 840 over
   *  600 「1.4倍」, 340 over 200 「1.7倍」); with none of its own the new value counts whole (140 「1.4倍」). A lower
   *  value changes nothing there: worded as the plain bonus. */
  const specialDamage = (v: number, lead = ""): string | null => {
    const own = ctx.specialBonus;
    if (own == null || v <= (own || 100)) return null;
    const x = `×${fmt(v / (own || 100))}`;
    last = { key: "status:212", dir: "+", unit: "%", v, stack: "doesn't stack", note: `special attack damage ${x}` };
    return `${lead}damage ${x} (direct-hit bonus ${v}%${own ? ` in place of its own ${own}%` : ""}), doesn't stack`;
  };

  /** AttackBonusStatusEffect: damage × v% while a status passes a test. ReferenceSenderUnit 1 tests the
   *  attacker's own status (its texts: 攻撃が10000以上の時, 耐久が高い程), else the enemy hit (攻撃が300以下の敵,
   *  防御0の敵); ValueType 2 = % of the maximum (耐久50%以上の敵), 1 = the value itself. */
  const attackBonus = (b: RawRow, v: number): string => {
    const stat = word(`status:${b.StatusType}`, `stat ${b.StatusType}`);
    const op = OP_SYMBOL[Number(b.ConditionOperator)] ?? `op${b.ConditionOperator}`;
    const val = `${b.ConditionValue ?? 0}${b.ValueType === 2 ? "%" : ""}`;
    // ≤ 100% of the maximum always holds: the bonus applies to every hit (e.g. 雷光王撃 「攻撃が0.5倍の術ダメージ」)
    const always = b.ValueType === 2 && op === "≤" && Number(b.ConditionValue) >= 100;
    // an on/off state tested "≥ 1" reads as the state itself: 「隠密状態の城娘が与えるダメージ1.3倍」 =
    // while it can't be targeted
    const isState = defs.labels[`statuskind:${b.StatusType}`]?.jp === "bool" && Number(b.ConditionValue) === 1
      && op === "≥";
    // 10302 = the giantification stage (0 when deployed)
    const stage = Number(b.StatusType) === 10302 && b.ReferenceSenderUnit;
    const at = Number(b.ConditionValue) || 0;
    const cond = always || (stage && op === "≥" && !at) ? ""
      : stage ? `at giantification stage ${at}${op === "≥" ? " or higher" : op === "≤" && at ? " or lower" : ""}`
      : isState ? stateCondition(stat, !!b.ReferenceSenderUnit)
      : b.ReferenceSenderUnit ? `while own ${stat} ${op} ${val}` : `against enemies with ${stat} ${op} ${val}`;
    // an AttackBonus row is its own damage multiplier, not an OnGiveDamage (与ダメージ) modifier: ranked
    // apart from "damage dealt %" even when its condition always holds
    last = { key: "dmg:bonus", dir: v >= 100 ? "+" : "-", unit: "×", v: v / 100, note: cond || "every hit" };
    // its own multiplier (AttackBonusStatusEffect), worded apart from OnGiveDamage's "damage dealt +N%"
    return `damage multiplier ×${fmt(v / 100)} (attack bonus)${cond ? ` ${cond}` : ""}`;
  };
  /** The fact an OnGiveDamage / OnTakeDamage row makes, when it applies to all damage. */
  const damageRowFact = (table: string, row: RawRow, v: number) => {
    const only = restriction(row).join(", ");
    const unit = row.ValueType === 2 ? "" : "%";
    if (table === "OnGiveDamageEffect" && (row.OGDEffectType === 1 || row.OGDEffectType === 2)) damageFact("dealt", row.OGDEffectType === 1 ? "+" : "-", unit, v, only);
    if (table === "OnTakeDamageEffect" && (row.OTDEffectType === 6 || row.OTDEffectType === 7)) damageFact("taken", row.OTDEffectType === 7 ? "+" : "-", unit, v, only);
  };

  /** Any EffectType / EnchantEffectType / UnitEffectID: a UnitEffect row (every such column in the
   *  game points into UnitEffect.atb); type 1 = a StatusModifierType, 3/7/9 = effect tables. */
  const unitEffect = (id: number, v: number): string | null => {
    const ue = defs.unit_effect[id];
    if (!ue) return null;
    const [type, actual] = ue;
    if (type === 1) return modifier(actual, v);
    if (type === 22 && defs.attack_bonus[actual]) return attackBonus(defs.attack_bonus[actual], v);
    // Types 2, 11, 12, 17 and 19 mirror the AbilityType of the same number, and ActualEffectID is a
    // StatusModifierType code; every row's text agrees with that reading:
    //   2  攻撃する度に対象の…低下: 104 DEF −, 54 Range −, 3 ATK −% on the unit it hits (AbilityType 2 攻撃した敵)
    //   11 攻撃する度に/攻撃毎に自身の…: 41 Targets +, 71 attack gap −%, 32 attack speed +, 1 ATK +%
    //   12 攻撃を受ける度に…上昇: 1 ATK +%, 101 DEF +%, 305 move +, 52 range +, 102 DEF +
    //   17 足止め時のみ…低下 / 足止め中は0: 3 ATK −%, 103 DEF −%, 204 regen −
    //   19 時間経過で徐々に (the 1 s timer of AbilityType 19): 52 range
    const smtTrigger = UNIT_EFFECT_TRIGGER[type];
    if (smtTrigger && defs.smt[actual]) {
      const special = type === 14 && actual === 91 ? specialDamage(v, `${smtTrigger}, `) : null;
      if (special) return special;
      const m = modifier(actual, v);
      // one colon per sentence: "each attack it makes, attacks lose direct-hit bonus"
      const body = m.replace(/^(attacks gain|attacks lose|attack properties set to): /, "$1 ");
      return type === 2 ? `on the unit it hits: ${body}` : type === 16 ? `the enemies it blocks: ${body}` : `${smtTrigger}, ${body}`;
    }
    // type 5 mirrors AbilityType 5 (Ki): 4 = natural Ki gain −% (「気の自然回復量が50%低下」 with 50,
    // 「…100%低下」 with 100), 5 = Ki taken on appearing (「登場時に気を20減らし」 with 20, returned on defeat)
    if (type === 5 && actual === 4) return `natural Ki gain −${v}%`;
    if (type === 5 && actual === 5) return `Ki −${v} when it appears (given back when it is defeated)`;
    // 3 = 「5秒ごとに気が2増加」 (with 2), 6 = 「気が5秒毎に4減少」 (with 4, 2 of 2 texts)
    if (type === 5 && actual === 3) { last = { key: "ki:periodic", dir: "+", unit: "/s", v: v / 5, note: `+${v} every 5s` }; return `Ki +${v} every 5s`; }
    if (type === 5 && actual === 6) { last = { key: "ki:periodic", dir: "-", unit: "/s", v: v / 5, note: `−${v} every 5s` }; return `Ki −${v} every 5s`; }
    const table = UNIT_EFFECT_TABLE[type];
    const row = table ? defs.effect_tables?.[table]?.[actual] : undefined;
    last = null;
    if (row) {
      const s = effectRow(table, row, v, modifier, ccName);
      // an ImmunityEffect words a modifier it blocks: not a change of its own
      last = null;
      damageRowFact(table, row, v);
      return s;
    }
    return `unit effect type ${type} #${actual} ${v}`;
  };

  /** "Castle girls in range", "All melee castle girls", "Self". */
  const who = (tg: number, ar: number): string => {
    // target 51: every carrier's description names one specific castle girl (the token's or item's castle)
    if (tg === 51) return "The castle girl named in the text";
    // code 1 alone is the lord: its abilities say 殿 every time it appears without 城娘 (11) / 伏兵 (33)
    // (「殿の特技です」, 「殿の攻撃と防御が90上昇」); with them, the texts call the group 「射程内の味方」
    if (tg === 1 && !ctx.enemyOwner) return cap(`${ar && defs.labels[`area:${ar}`]?.jp === "全て" ? "the " : ""}lord (殿)${ar && defs.labels[`area:${ar}`]?.jp === "射程内" ? " in range" : ""}`);
    const textJp = !defs.labels[`target:${tg}`] && TEXT_TARGETS[tg];
    const t = ctx.enemyOwner && ENEMY_OWNER_TARGET[tg] ? ENEMY_OWNER_TARGET[tg]
      : textJp ? (tagEN(textJp) ?? textJp) : tg === 905 ? GROUP_905 : tg ? word(`target:${tg}`, `target ${tg}`) : "";
    const aJp = ar ? defs.labels[`area:${ar}`]?.jp : undefined;
    if (aJp === "自身" || defs.labels[`target:${tg}`]?.jp === "自身") {
      if (aJp) word(`area:${ar}`, "");
      return "Self";
    }
    if (aJp) word(`area:${ar}`, "");
    if (defs.labels[`target:${tg}`]?.jp.startsWith("自身")) return cap(t);
    if (aJp === "射程内") return cap(`${t} in range`);
    if (aJp === "全て") return cap(`all ${t}`);
    return cap(t || (ar ? `area ${ar}` : ""));
  };

  /** "Missile #4357: DEF −25%, for 15s" from a Missile.atb id. */
  const missile = (id: number): string => {
    const mods = defs.missiles[id] ?? [];
    const cc = defs.missile_cc?.[id];
    const rep = defs.missile_repeat?.[id];
    const parts = mods.map(([code, v, ms]) => { const m = modifier(code, v); stash(ms ? forTime(ms) : ""); return `${m}${ms ? `, ${forTime(ms)}` : ""}`; });
    if (rep) parts.unshift(`hits ${rep[0] + 1} times${rep[1] ? `, ${fmt(rep[1] / 1000)}s apart` : ""}`);
    const dde = defs.missile_dde?.[id];
    const ddeRow = dde ? defs.effect_tables?.DealDamageEffect?.[dde[0]] : undefined;
    if (dde && ddeRow) { parts.push(`${effectRow("DealDamageEffect", ddeRow, dde[1], modifier, ccName)}${dde[2] ? `, for ${fmt(dde[2] / 1000)}s` : ""}`); last = null; }
    if (cc) parts.unshift(`inflicts ${ccName(cc[0])}${cc[1] ? ` (${forTime(cc[1]).replace(/^for /, "")})` : ""}`);
    if (!parts.length) return `missile #${id} (no extra effects)`;
    return `missile #${id}: ${parts.join("; ")}`;
  };

  // the most a growing or per-count row reaches (its LimitValue), for the ranking
  let rowMax = 0;
  let skipEvery = false;
  const PER_COUNT = new Set([2, 5, 6, 7, 10, 14, 17, 18]);
  const tail = (): string => {
    const parts: string[] = [];
    // AbilityTypeDetail 3 = a growing effect (FUN_00ae8ae0): each trigger counts, and once the count
    // reaches AbilityEffectDetail (0 = every trigger) EffectValue is added again, capped at LimitValue;
    // with EnableReverseEffect (反転化有効) it subtracts instead while the unit's status 315 反転化 is on
    // (FUN_00546780 passes 315 as FUN_00ae8ae0's 3rd argument). AbilityType 19 triggers on a 1 s timer (FUN_005090b0,
    // 30 frames at DAT_00c6d97c = 30 fps), so its AbilityEffectDetail is seconds per step.
    // only ability types whose handler reads AbilityTypeDetail as a condition kind (FUN_00af8580 is
    // called for types 1, 2, 11-19, 23; type 10 runs the same kind loop in FUN_00af7830)
    const KIND_TYPES = new Set([1, 2, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 23]);
    // (type 10 only for TypeDetail 3: FUN_00af7830 sends 1 to damage, 2 to a heal record)
    // FUN_00ae8ae0 runs only when the same source re-applies a still-active status set, and clamps the
    // grown value to LimitValue (min(value, limit); limit 0 clamps to 0), so rows without a LimitValue
    // never grow: all 281 such rows (type 10 Great Magic, type 1 auras) describe a fixed amount, all
    // 572 with one describe ずつ/上限 growth
    const growing = kind === "ability" && r.AbilityTypeDetail === 3 && KIND_TYPES.has(Number(r.AbilityType))
      && typeof r.LimitValue === "number" && r.LimitValue !== 0;
    // With a count (AbilityEffectDetail N > 1) the amount comes on every Nth trigger, not on the first, and the N
    // triggers must follow each other within DurationInMillis. 興国寺城's special attack (N 3, stock +1 up to 1,
    // 35ms): 「特殊攻撃で敵を3体以上撃破した時､自身の特殊攻撃ゲージが最大になる」.
    let counted = false;
    if (growing && num("AbilityEffectDetail") > 1 && r.AbilityType !== 19 && !num("EnableReverseEffect")) {
      const n = num("AbilityEffectDetail");
      const noun = STEP_NOUN[Number(r.AbilityType)]?.[1] ?? "triggers";
      const win = num("DurationInMillis") || num("EffectDuration");
      const winText = win >= 999999 ? "" : win >= 100 ? `${fmt(win / 1000)}s` : `${win}ms`;
      parts.push(`once every ${n} ${noun}${winText ? ` (each within ${winText} of the last, else the count starts over)` : ""}`);
      counted = true;
    } else if (growing) {
      const n = num("AbilityEffectDetail");
      const rev = num("EnableReverseEffect");
      const step = r.AbilityType === 19
        ? (n > 1 ? `every ${n}s` : "every second")
        : (n > 1 ? `every ${n} ${STEP_NOUN[Number(r.AbilityType)]?.[1] ?? "triggers"}` : `each ${STEP_NOUN[Number(r.AbilityType)]?.[0] ?? "trigger"}`);
      parts.push(`grows by that amount ${step}${rev ? ` (shrinks instead while ${word("status:315", "status 315")} is on)` : ""}`);
    } else if (kind === "ability" && KIND_TYPES.has(Number(r.AbilityType)) && !(r.AbilityType === 10 && r.AbilityTypeDetail !== 3) && CONDITION[num("AbilityTypeDetail")]) {
      const c = CONDITION[num("AbilityTypeDetail")](num("AbilityEffectDetail"), (id) => word(`trait:${id}`, `trait ${id}`));
      if (c) parts.push(c);
    } else {
      // AbilityEffectDetail >= 1000 is the "N秒毎" interval of the clause (27 of 34 descriptions)
      const every = num("AbilityEffectDetail");
      if (every >= 1000 && !skipEvery) parts.push(`every ${fmt(every / 1000)}s`);
      else if (every && !(r.AbilityType === 6 && CLASS_ABILITY[Number(r.AbilityTypeDetail)])
        && !(r.AbilityType === 21 && r.AbilityTypeDetail === 2 && defs.labels["fieldpulse:2"])) used.delete("AbilityEffectDetail");
    }
    const loc = num("AbilityLocationType");
    if (loc && defs.labels[`location:${loc}`]) parts.push(`when on ${word(`location:${loc}`, "")} tiles`);
    else if (loc) used.delete("AbilityLocationType");
    const ms = counted ? 0 : num("DurationInMillis") || num("EffectDuration");
    // values under 0.1s never match a duration in the descriptions; they stay in the raw fields
    // under 0.1s: a status that lasts a few frames (e.g. the 0.035s Move speed −1000 of 後退させる knockback)
    if (ms >= 100) parts.push(forTime(ms));
    else if (ms) parts.push(`for ${ms}ms`);
    const p = num("ProbabilityOfActivation");
    if (p) parts.push(`${p}% chance`);
    const lim = num("LimitValue");
    if (lim) parts.push(lim < 0 ? `down to −${limitFmt(-lim)}` : `up to ${limitFmt(lim)}`);
    if (lim > 0 && (growing || (kind === "ability" && KIND_TYPES.has(Number(r.AbilityType)) && PER_COUNT.has(Number(r.AbilityTypeDetail))))) rowMax = lim;
    // Ability.atb bool columns, worded from their own header names
    if (num("GrowUpLimitOnly")) parts.push("only at max giantification (最大化)");
    if (num("Growup")) parts.push("activates on giantification (巨大化時発動)");
    if (num("InvalidEachGrowUpCorrection")) parts.push("no giantification scaling (変位補正無効)");
    if (!growing && num("EnableReverseEffect")) parts.push("reversible (反転化有効)");
    num("Passive");
    return parts.length ? `, ${parts.join(", ")}` : "";
  };

  const text: string[] = [];

  if (kind === "ability") {
    const at = num("AbilityType"), atd = num("AbilityTypeDetail"), v = num("EffectValue");
    const smt = num("StatusModifierType");
    const subject = who(num("AbilityTargetType"), num("AbilityAreaType"));
    const trigKey = `trigger:${at}`;
    const typeKey = `abtype:${at}`;
    // type 19 runs on the 1 s timer; its step interval is worded in tail() from the exe, not from text
    const trigger = at === 19 && atd === 3 ? ""
      : defs.labels[trigKey] ? word(trigKey, "") : defs.labels[typeKey] ? word(typeKey, "") : "";
    // type 2 (攻撃した敵): its 自身 rows land on the enemy hit (their descriptions: 自身が攻撃した敵の…低下)
    const lead = at === 2 && trigger && subject === "Self" ? "On hit, the enemy it attacks: "
      : at === 16 && trigger ? "Enemies it blocks: "
      : trigger
      ? `${cap(trigger)}${subject ? `, ${subject.charAt(0).toLowerCase()}${subject.slice(1)}` : ""}: `
      : subject ? `${subject}: ` : "";
    // EachGrowUp with GrowUpLimitOnly is a flat amount once at max size: every such row's text says so
    // (九龍城砦「最大化時、攻撃が敵の防御を40%無視」, 高鍋城「最大化時、射程内の城娘の耐久が15%上昇」; 5 of 5)
    const perGrowUp = num("EachGrowUp") && !num("GrowUpLimitOnly") ? `, ${word("field:EachGrowUp", "per giantification")}` : "";
    // receiver and side of the row's stat changes, for the ranking
    const tgJp = defs.labels[`target:${num("AbilityTargetType")}`]?.jp;
    const hitEnemy = at === 2 && trigger && subject === "Self";
    const factWho = hitEnemy ? "Enemy hit" : at === 16 && trigger ? "Enemies it blocks" : subject || "—";
    const factSide = hitEnemy || (at === 16 && trigger) ? "enemy" : subject === "Self" ? "ally" : sideOfTarget(tgJp);
    /** File the last worded change; the note is the trigger + the sentence's tail. */
    const file = (tl: string, extra = "") => take(factWho, factSide, [trigger && !hitEnemy && !(at === 16) ? cap(trigger) : "", extra, tl.replace(/^, /, "")].filter(Boolean).join(", "));
    if (at === 21 && link && Number(link.field.FieldEffectType) === 3) {
      // FieldEffectType 3: an area (radius EffectArea) that applies EnchantEffect Param1 to the units in it;
      // the stratagem's EnchantEffect rows are those effects (e.g. 11080: radius 300 = 「範囲:特大」)
      text.push(`Area effect, radius ${link.field.EffectArea ?? "?"}: the effects below apply to units in the area`);
    } else if (at === 21 && link) {
      // on-defeat field effect: Param3 = damage as % of ATK (its descriptions print Param3/100 倍
      // in 63 of 64 cases); the missile's modifiers are what the field applies
      const f = link.field, m = link.missile;
      const parts: string[] = [];
      const dmg = typeof f.Param3 === "number" ? f.Param3 : 0;
      // FieldEffectType 2 / 5 are heal fields: Param3 is the heal (「範囲内の城娘と殿を攻撃の5倍の値で回復」 = 500,
      // 「攻撃の3倍で回復」 = 300; the small 5-10 values are the continuous heals 「継続的に回復する」)
      const ft = Number(f.FieldEffectType);
      if (dmg) parts.push(ft === 2 || ft === 5 ? `heal ×${fmt(dmg / 100)} ATK` : `damage ×${fmt(dmg / 100)} ATK`);
      // the missile hits again (DamageRepeatNum), or equal rows of the field fire it again (fieldShots)
      const hits = (link.times ?? 1) * (1 + (Number(m.DamageRepeatNum) || 0)), gap = link.times ? 0 : Number(m.RepeatDamageDelayMillis) || 0;
      if (hits > 1) parts.push(`hits ${hits} times${gap ? `, ${fmt(gap / 1000)}s apart` : ""}`);
      // the field's missile (Param1) may carry a crowd control: CrowdControlType + DurationInMillis1
      const mcc = Number(m.CrowdControlType ?? 0);
      if (mcc) parts.push(`inflicts ${ccName(mcc)}${m.DurationInMillis1 ? ` (${forTime(Number(m.DurationInMillis1)).replace(/^for /, "")})` : ""}`);
      // Missile.DealDamageEffectID (ダメージ発生効果) + DealDamageEffectValue
      const dde = Number(m.DealDamageEffectID ?? 0);
      const ddeRow = dde ? defs.effect_tables?.DealDamageEffect?.[dde] : undefined;
      if (ddeRow) parts.push(effectRow("DealDamageEffect", ddeRow, Number(m.DealDamageEffectValue ?? 0), modifier, ccName)
        + (m.DealDamageEffectDurationInMillis ? `, for ${fmt(Number(m.DealDamageEffectDurationInMillis) / 1000)}s` : ""));
      last = null;
      for (const i of [1, 2]) {
        const code = Number(m[`StatusModifierType${i}`] ?? 0), val = Number(m[`StatusEffectValue${i}`] ?? 0);
        const ms = Number(m[`DurationInMillis${i}`] ?? 0);
        if (code) { parts.push(`${modifier(code, val)}${ms ? `, ${forTime(ms)}` : ""}`); stash(ms ? forTime(ms) : ""); }
      }
      // 21/2 (while deployed): AbilityEffectDetail = re-apply interval in ms (text-supported, see fieldpulse:2)
      const pulse = num("AbilityTypeDetail") === 2 ? num("AbilityEffectDetail") : 0;
      const every = pulse && defs.labels["fieldpulse:2"] ? (word("fieldpulse:2", ""), `, re-applied every ${fmt(pulse / 1000)}s`) : "";
      if (pulse && !every) used.delete("AbilityEffectDetail");
      // the re-apply interval is AbilityEffectDetail, which tail() would print again
      if (every) skipEvery = true;
      const tl = tail();
      // who the field's missile lands on is FieldEffect.TargetType, not the ability's target (its 自身 is where the
      // field starts): 2 = the enemy that defeated her (「自身を撃破した敵の防御が9秒間0」), 3 = enemies in the area
      // (「射程内の敵の移動速度が…」, also on heal fields: 「射程内敵の被ダメ40%上昇」), 4 = herself, 5 = allies in the area
      // (「射程内の味方の攻撃が20秒間1.5倍」)
      const fieldWho: Record<number, [string, "ally" | "enemy"]> = {
        2: ["Enemy that defeated her", "enemy"], 3: ["Enemies in the area", "enemy"], 4: ["Self", "ally"], 5: ["Allies in the area", "ally"],
      };
      // a stratagem's field (no TargetType, no ability target): its kind says who is in it — 1 damage fields hit
      // enemies (「範囲内の敵に攻撃の3.5倍のダメージ」), 4 enemies and allies (「範囲内の敵、味方全てに…「絶望」」),
      // 2 / 5 / 7 heal / support fields reach allies (「範囲内の城娘と殿を…回復」)
      const byKind: [string, "ally" | "enemy"] | undefined = f.TargetType != null || num("AbilityTargetType") ? undefined
        : ft === 1 ? ["Enemies in the area", "enemy"] : ft === 4 ? ["Enemies and allies in the area", "enemy"] : ["Allies in the area", "ally"];
      const [fw, fs] = fieldWho[Number(f.TargetType)] ?? byKind ?? [factWho, factSide];
      fileBag(fw, fs, [trigger ? cap(trigger) : "", `${every}${tl}`.replace(/^, /, "")].filter(Boolean).join(", "));
      // the field's size: FieldEffect.EffectArea is its radius (1 = the unit's own range, not a size)
      const r = Number(f.EffectArea) || 0;
      const size = r > 1 ? `, in an area of radius ${r}${FIELD_SIZE[r] ? ` (範囲:${FIELD_SIZE[r]})` : ""}` : "";
      text.push(`Field effect: ${parts.join("; ") || "(no decoded effect)"}${every}${tl}${size}`);
    } else if (num("UnitEffectID") && defs.unit_effect[num("UnitEffectID")]) {
      // UnitEffect.atb dispatch: ActualEffectID is in exactly one table for these types (every row)
      const id = num("UnitEffectID");
      const [type, actual] = defs.unit_effect[id];
      if (type === 1) {
        const m = modifier(actual, v), tl = tail();
        file(tl, perGrowUp.slice(2));
        text.push(`${lead}${m}${perGrowUp}${tl}`);
      } else {
        const known = (type === 22 && defs.attack_bonus[actual]) || (UNIT_EFFECT_TABLE[type] && defs.effect_tables?.[UNIT_EFFECT_TABLE[type]]?.[actual]);
        if (!known) used.delete("UnitEffectID");
        const body = unitEffect(id, v) ?? `unit effect ${id} ${v}`;
        const tl = tail();
        file(tl, perGrowUp.slice(2));
        text.push(`${lead}${body}${perGrowUp}${tl}`);
      }
    } else if (at === 6 && (atd === 2 || atd === 4)) {
      // class-ability types 6/2 and 6/4: EffectValue is a Missile.atb id (every such row)
      // the castle girl's attack fires this missile: its changes land on the enemy hit
      const body = lead ? missile(v) : cap(missile(v)), tl = tail();
      fileBag("Enemy hit", "enemy", [trigger ? cap(trigger) : "", tl.replace(/^, /, "")].filter(Boolean).join(", "));
      text.push(`${lead}${body}${tl}`);
    } else if (at === 9 && defs.effect_tables?.DealDamageEffect?.[atd]) {
      // AbilityType 9 handler FUN_00af5150: AbilityTypeDetail looked up by FUN_00aa9b40 = DealDamageEffectID
      // (all 35 ids in the data are DealDamageEffect rows; e.g. 1028 = magic, ATK, every 2s = 2秒毎に攻撃の
      // 0.5倍の術ダメージ with EffectValue 50), EffectValue = amount (FUN_00aedeb0)
      const row = defs.effect_tables.DealDamageEffect[atd];
      text.push(`${lead}${effectRow("DealDamageEffect", row, v, modifier, ccName)}${perGrowUp}${tail()}`);
    } else if (at === 8 && (atd === 1 || atd === 2)) {
      // AbilityType 8 handler FUN_00af5bb0: OnGiveDamage of type = AbilityTypeDetail with ValueType 1 (%)
      // (FUN_00af2310(type, 1, ...)); it never reads StatusModifierType
      num("StatusModifierType");
      const tl = tail();
      damageFact("dealt", atd === 1 ? "+" : "-", "%", v);
      file(tl, perGrowUp.slice(2));
      text.push(`${lead}${effectRow("OnGiveDamageEffect", { OGDEffectType: atd, ValueType: 1 }, v, modifier, ccName)}${perGrowUp}${tl}`);
    } else if (at === 3 && atd >= 1 && atd <= 11) {
      // FUN_00af72f0 never reads StatusModifierType (2 rows set it; their texts say 被ダメージ上昇)
      num("StatusModifierType");
      // AbilityType 3 handler FUN_00af72f0: OnTakeDamage effect of type = AbilityTypeDetail, ValueType per
      // type (FUN_00aee620 2nd arg: 2 = flat for 4, 5, 9, 10, 11; 1 = % otherwise); Effect = hit visual id
      num("Effect");
      const vt = [4, 5, 9, 10, 11].includes(atd) ? 2 : 1;
      const tl = tail();
      if (atd === 6 || atd === 7) { damageFact("taken", atd === 7 ? "+" : "-", "%", v); file(tl, perGrowUp.slice(2)); }
      text.push(`${lead}${effectRow("OnTakeDamageEffect", { OTDEffectType: atd, ValueType: vt }, v, modifier, ccName)}${perGrowUp}${tl}`);
    } else if (at === 6 && CLASS_ABILITY[atd]) {
      const name = atd === 7 ? defs.ability_names?.[v] : undefined;
      const shots = atd === 6 ? motionHits(defs, v) : null;
      text.push(`${lead}${shots ? shots.text : CLASS_ABILITY[atd](v, num("AbilityEffectDetail"))}${name ? ` 「${name}」` : ""}${tail()}`);
    } else if (at === 5 && atd === 1) {
      // natural Ki tick FUN_0042ce10: 1 Ki (100 units) per tick + EffectValue units; a 2nd/3rd unit with
      // the same effect counts 1/2, 1/4 (BattleSystemConfig 205 = 2)
      word("abilitytype:5/1", "");
      const tl = tail();
      last = { key: "ki:natural", dir: "+", unit: "%", v, stack: "a 2nd/3rd such unit counts ½/¼" };
      file(tl);
      text.push(`${lead}Natural Ki gain +${v}% (+${fmt(v / 100)} Ki per tick; a 2nd/3rd such unit counts ½/¼)${tl}`);
    } else if (at === 5 && atd === 3) {
      // periodic Ki generation: EffectValue Ki every DurationInMillis
      const ms = num("DurationInMillis");
      if (ms > 0) {
        last = { key: "ki:periodic", dir: "+", unit: "/s", v: Math.round((v / (ms / 1000)) * 1000) / 1000, note: `+${v} every ${fmt(ms / 1000)}s` };
        // Ki is the side's shared pool, whoever the row names
        take("Your side", "ally");
      }
      // DurationInMillis is the interval here, so not tail(): only its location (【水上】10秒毎に気が追加で2増加)
      // and its LimitValue cap (as on every other row)
      const loc = num("AbilityLocationType"), lim = num("LimitValue");
      const where = loc && defs.labels[`location:${loc}`] ? `, when on ${word(`location:${loc}`, "")} tiles` : "";
      text.push(`${lead}Ki +${v} every ${fmt(ms / 1000)}s${where}${lim > 0 ? `, up to ${lim}` : ""}`);
    } else if (at === 22 && atd && defs.attack_bonus[atd]) {
      // AbilityTypeDetail = AttackBonusStatusEffectID (operators as the descriptions word them: 以下 ≤, 以上 ≥)
      const body = attackBonus(defs.attack_bonus[atd], v), tl = tail();
      file(tl, perGrowUp.slice(2));
      text.push(`${lead}${body}${perGrowUp}${tl}`);
    } else if (smt) {
      const how = at > 1 && !trigger && at !== 22 && !(at === 19 && atd === 3) ? ` (ability type ${at}${atd ? `/${atd}` : ""})` : "";
      // type 14 rows are the special attack's alone (their lead says so); type 1 rows count for it too
      const special = smt === 91 && r.AbilityTargetType === 2 && (at === 14 || (at === 1 && ctx.specialBonus))
        ? specialDamage(v, at === 1 ? "special attack " : "") : null;
      const m = special ?? modifier(smt, v), tl = tail();
      // an unnamed ability type: its trigger is unknown, so it isn't ranked
      if (how) last = null;
      file(tl, perGrowUp.slice(2));
      text.push(`${lead}${m}${perGrowUp}${tl}${how}`);
    } else {
      const key = `abilitytype:${at}/${atd}`;
      // AbilityType 1 with no modifier, no unit effect and no value does nothing (placeholder rows)
      if (at === 1 && !atd && !v) { text.push(`${lead}no effect (an empty row in the data)${tail()}`); return finish(); }
      const body = `${word(key, `ability type ${at}/${atd}`)} ${amountFor(key, v)}`, tl = tail();
      labelFact(key, v);
      file(tl, perGrowUp.slice(2));
      text.push(`${lead}${body}${perGrowUp}${tl}`);
    }
  } else if (kind === "organized" || kind === "always" || kind === "quest" || kind === "potential" || kind === "placement") {
    const et = num("EffectType"), v = num("EffectValue"), key = `effecttype:${et}`;
    let lead = "";
    // potential / always rows have no target columns: they change the card itself
    let factWho = kind === "potential" ? "Self" : "—";
    let factSide: "ally" | "enemy" = "ally";
    if (kind === "placement") {
      // PlacementEffect: TargetType = who standing on the spot gets it (ability-target registry: 11 城娘,
      // 501 平を含む城, …); EffectTextureID / AttributeMatchEffectID are the spot's look
      const tg = num("TargetType");
      num("EffectTextureID"); num("AttributeMatchEffectID");
      const jp = targetJp(defs, tg);
      const en = jp ? (JP_EN[jp] ?? tagEN(jp) ?? jp) : `target ${tg}`;
      factWho = `${cap(en)} placed on the spot`;
      lead = `${factWho}: `;
    }
    if (kind === "organized") {
      // formation TargetType / AreaType: own vocabulary, named from formation descriptions only
      const tg = num("TargetType"), ar = num("AreaType");
      const mapJp = !defs.labels[`otarget:${tg}`] && (MAP_TARGETS[tg] ?? TEXT_TARGETS[tg]);
      // a code with no formation label still has its ability-target name (same exe registry)
      const t = mapJp ? (JP_EN[mapJp] ?? tagEN(mapJp) ?? mapJp)
        : tg && !defs.labels[`otarget:${tg}`] && defs.labels[`target:${tg}`] ? word(`target:${tg}`, "")
        : tg === 905 ? GROUP_905 : tg ? word(`otarget:${tg}`, `target ${tg}`) : "";
      const aJp = ar ? defs.labels[`oarea:${ar}`]?.jp : undefined;
      if (aJp) word(`oarea:${ar}`, "");
      const enemyTarget = sideOfTarget(defs.labels[`otarget:${tg}`]?.jp ?? MAP_TARGETS[tg] ?? TEXT_TARGETS[tg]) === "enemy";
      const subject = aJp === "部隊" ? (enemyTarget ? `all ${t}` : `${t} in the formation`) : aJp === "全て" ? `all ${t}` : t || (ar ? `area ${ar}` : "");
      if (subject) lead = `${cap(subject)}: `;
      factWho = subject ? cap(subject) : "—";
      factSide = sideOfTarget(defs.labels[`otarget:${tg}`]?.jp ?? MAP_TARGETS[tg] ?? TEXT_TARGETS[tg]);
      // a formation row with no EffectType: the ability's effects are its quest rows (QuestType)
      if (!et && !v) { text.push("No formation effect of its own (its effects are the quest-only rows)"); return finish(); }
    }
    if (kind === "quest") {
      const qt = num("QuestType");
      const ex = defs.quest_types?.[qt];
      const subject = who(num("AbilityTargetType"), num("AbilityAreaType"));
      lead = `In quest type ${qt}${ex?.length ? ` (${ex.join(", ")}…)` : ""}${subject ? `, ${subject.charAt(0).toLowerCase()}${subject.slice(1)}` : ""}: `;
      num("Passive");
    }
    let resolved = unitEffect(et, v);
    if (resolved == null) { resolved = `${word(key, `effect ${et}`)} ${amountFor(key, v)}`; labelFact(key, v); }
    // a spot's bonus stacks with the terrain bonus (its texts: 地形属性と重複); one spot, one occupant
    if (kind === "placement") resolved = resolved.replace(/, doesn't stack$/, "");
    // formation specialties all add up with each other (FUN_00588220 -> FUN_005894a0 applies every row in turn,
    // no strongest-only step), unlike battle buffs
    if (kind === "organized") {
      resolved = resolved.replace(/, doesn't stack\b/g, ", stacks");
      const lf = last as { stack?: string } | null;
      if (lf?.stack === "doesn't stack") lf.stack = "stacks";
    }
    const tl = tail();
    // quest-only rows apply in one quest type only: not ranked
    if (kind === "quest") last = null;
    take(factWho, factSide, tl);
    text.push(`${lead}${resolved}${tl}`);
  } else if (kind === "location") {
    // LocationEffect (GimmickType 4): EffectType 1 turns the spot into a melee/ranged spot (240, 8189, 8392,
    // 8434: 「配置場所を「近接/遠隔マス」に変更」), 2 only strengthens it (8208 「指定した配置場所を強化」,
    // 97014 「近接配置マスを強化」); Param2 is the PlacementEffectID (rows listed below)
    const et = num("EffectType");
    num("Param1"); num("Param2"); num("Param3"); num("StartEffect"); num("ActiveEffect");
    if (et === 1) text.push("Turns the chosen placement spot into a melee/ranged spot (近接/遠隔マス)");
    else if (et === 2) text.push("Strengthens the chosen placement spot");
    else text.push(`Placement spot effect type ${et}`);
    // TargetType = which spots it can be used on, named by the stratagems' own texts
    const tt = num("TargetType");
    const spots = LOCATION_TARGETS[tt];
    text.push(spots ? `Can be used on: ${spots}` : `Can be used on spot type ${tt}`);
    if (num("Param2")) text.push("Whoever is placed there gets the effects below");
  } else if (kind === "special_attack") {
    // SpecialAttack.atb row: the special attack fires its MissileID (ミサイル) / SpreadMissileID (拡散ミサイル);
    // their DealDamageEffect / modifiers are the hit's extra effects (e.g. 敵の現在耐久の10%のダメージ)
    for (const f of ["MissileID", "SpreadMissileID"]) {
      const id = num(f);
      if (id) { const m = missile(id); fileBag("Enemy hit", "enemy", "special attack"); text.push(`Special attack ${m}`); }
    }
    // AttackMotionID: the motion's shots are the 「N連続攻撃」 of its text (#7751: 5 shots). A missile that repeats says so above
    const motion = motionHits(defs, num("AttackMotionID"), num("MissileID"));
    if (motion && motion.hits > 1) text.push(`Special attack: ${shotText(motion.text, ctx.shots)}`);
  } else if (kind === "enchant") {
    const secs = num("DurationInSeconds");
    const dur = secs ? `, for ${fmt(secs)}s` : "";
    // TargetType 2: the stratagem only targets its user (its texts say 自分のみ)
    const tt = num("TargetType");
    const self = defs.labels[`etarget:${tt}`]?.jp === "自分のみ" && !num("TargetSet");
    if (self) word(`etarget:${tt}`, "");
    // AreaOfEffect 1: the ally modifiers land on castle girls inside the target's range, not on the
    // target itself (its texts say 「対象の射程内(の)城娘」: 64 of 64 that name them, e.g. [裏]松代城)
    const ally = ctx.fieldArea ? ctx.areaWho ?? "Units in the area"
      : num("AreaOfEffect") === 1 ? `Castle girls in ${self ? "range" : "the target's range"}`
      : self ? "Self" : "Target";
    for (const i of [1, 2, 3]) {
      const code = num(`AllyModifierType${i}`), v = num(`AllyEffectValue${i}`);
      if (code) { const m = modifier(code, v); take(ally, "ally", dur); text.push(`${ally}: ${m}${dur}`); }
    }
    // MissileID / SpreadMissileID replace the receiver's weapon shot (「攻撃した敵の…低下」): their changes land on
    // the enemy hit; ShotMissileID is the stratagem's own shot at its target (「対象の攻撃が100上昇」)
    for (const f of ["MissileID", "SpreadMissileID", "ShotMissileID"]) {
      const id = num(f);
      if (!id) continue;
      const m = missile(id);
      if (f === "ShotMissileID") fileBag(ally, "ally"); else fileBag("Enemy hit", "enemy", `with ${ally === "Self" ? "its" : "the target's"} attacks${dur}`);
      text.push(`${ally}: ${m}`);
    }
    // AttackMotionID: the attack motion while the stratagem lasts; its shots are the consecutive attacks of the
    // texts (#203, 江尻城: 3連続で攻撃). A motion with one plain shot changes nothing worth a line
    const motionId = num("AttackMotionID");
    const motion = motionId > 0 ? motionHits(defs, motionId) : null;
    if (motion && ctx.shots !== "aura" && !motion.text.endsWith(": 1 hit per attack")) text.push(`${ctx.fieldArea ? ally : self ? "Self" : "Target"}: ${shotText(motion.text, ctx.shots)}${dur}`);
    // EnchantEffect columns worded from their own header names
    const bq = num("BarrierQuantity");
    if (bq) text.push(`${ally}: barrier (バリア) blocks up to ${bq} damage${dur}`);
    if (num("DistributeDamage")) text.push(`${ally}: damage taken is split among all deployed castle girls (ダメージ分散)${dur}`);
    if (num("ActivateAbility")) text.push(`${ally}: its skill (特技) activates (特技発動)`);
    if (num("TransformDisabled")) text.push(`${ally}: unit change disabled (ユニット変更無効)`);
    const sa = num("SpecialAttackID");
    if (sa) text.push(`${ally}: uses special attack #${sa} (特殊攻撃ID)`);
    const ohd = num("OnHitEffectDuration");
    if (ohd) text.push(`on-hit effects last ${fmt(ohd / 1000)}s (着弾効果時間)`);
    // who it can be used on (TargetSet members, else the TargetType: 「(近接城娘が対象)」); a field's
    // receivers already say it ("Cannon castle girls in the area")
    num("TargetSet");
    const usable = ctx.fieldArea ? undefined : enchantTargetName(defs, r, false);
    if (usable) text.push(`Can be used on (発動対象): ${usable}`);
    // named by the game's own field: the stratagem can't be used while a special attack is running
    if (num("SpecialAttackingInvalidActivate")) text.push("Can't be used during a special attack");
    // the effect-set rows listed below this one
    num("AllyEffectSetID");
    num("OpponentEffectSetID");
    // the unit becomes its transformed card (shown in "During stratagem")
    if (num("TransformEnabled") || num("TransformEnabledCT")) text.push(`${ally}: transforms${dur.replace(/^, /, " ")}`);
    const oa = num("OpponentAreaType");
    const enemies = defs.labels[`oparea:${oa}`] ? `Enemies ${word(`oparea:${oa}`, "")}` : "Enemies";
    if (oa && !defs.labels[`oparea:${oa}`]) used.delete("OpponentAreaType");
    for (const i of [1, 2, 3]) {
      const code = num(`OpponentModifierType${i}`), v = num(`OpponentEffectValue${i}`);
      if (code) { const m = modifier(code, v); take(enemies, "enemy", dur); text.push(`${enemies}: ${m}${dur}`); }
    }
    const red = num("TakeDamageReductionRate");
    if (red) { damageFact("taken", "-", "%", red); take(ally, "ally", dur); text.push(`${ally}: damage taken −${red}%${dur}`); }
    if (!text.length && secs && (r.AllyEffectSetID || r.OpponentEffectSetID)) text.push(`Lasts ${fmt(secs)}s; effects listed below`);
  } else if (kind === "enchant_set") {
    const et = num("EnchantEffectType"), v = num("EffectValue"), key = `enchanttype:${et}`;
    // who: EffectAreaType (対象 = the target itself, 対象の射程内 = inside its range) + EffectTargetType
    const st = num("EffectTargetType"), sa = num("EffectAreaType");
    const area = defs.labels[`sarea:${sa}`]?.jp ?? SET_AREA_TEXT[sa];
    if (defs.labels[`sarea:${sa}`]) word(`sarea:${sa}`, "");
    const t = defs.labels[`starget:${st}`] ? word(`starget:${st}`, "") : "";
    let subject = "";
    // the receiver code, by the ability-target registry the sets share (exe); code 2 = the target itself
    // code 1 alone is the lord, as in abilities: 「殿と全ての城娘の回復が150上昇」 (3/1 + 3/11 rows)
    const recv = st !== 2 && st !== 1 ? targetJp(defs, st) : undefined;
    const recvEn = st === 1 ? "the lord (殿)" : recv ? (JP_EN[recv] ?? tagEN(recv) ?? recv) : undefined;
    // generic group words read lower-case after "all"; proper names (Hokkaido, New Year, weapons) keep theirs
    const lower = (x: string) => (/^(Castle|Melee|Ranged|Ambush|Allies|Enemies|Enemy|Units|Flying)\b/.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x);
    // EffectAreaType 3 reaches every such unit on the map: its texts say 全ての / 全城娘 / 全敵, or name
    // the owner's ambush units wherever they stand (sarea:3's mined 「対象」 only echoes 「対象の…」)
    if (sa === 3 && recvEn) subject = /^(Own |the lord)/.test(recvEn) ? cap(recvEn) : `all ${lower(recvEn)}`;
    // area 対象: the target itself, whatever the code. Its codes there are not receivers: they tell the
    // rows of one decaying ladder apart (九鬼の大鉄甲 「防御が1000上昇（5秒毎に200低下)」 = DEF +200 for
    // 5/10/15/20/25 s under codes 2/12/402/403/303; 久留米城 2/13/402/403/806 = 4/8/12/16/20 s)
    else if (area === "対象") subject = ctx.fieldArea ? ctx.areaWho ?? "Units in the area" : "Target";
    else if (area === "対象の射程内") {
      // set targets share the ability-target registry (exe): 15 城娘(自身を除く), 33 伏兵, 867 [夏]城娘,
      // 32 own ambush units. Their mined 「対象」 label only echoes the stratagem's own target word.
      const who = recvEn ?? (t && t !== "対象" ? t : "units");
      subject = `${who} in ${ctx.selfOnly ? "range" : "the target's range"}`;
    }
    else if (t) subject = t;
    // a code with no set-target label still has its ability-target name (same exe registry)
    else if (defs.labels[`target:${st}`]) subject = `${word(`target:${st}`, "")}${sa ? ` (area ${sa})` : ""}`;
    else subject = `target ${st}${sa ? `, area ${sa}` : ""}`;
    // a 自分のみ stratagem's target is its user
    if (ctx.selfOnly && subject === "Target") subject = "Self";
    // EffectDetailType (ユニット効果詳細) / EffectDetailValue are the ability condition kind and its
    // parameter d (FUN_00548d20): rows agree with their stratagem texts (2 敵1体につき, 5 大破数に応じて,
    // 6 城娘1体につき, 7 味方1体につき, 9 d=5 最大化時, 10 d=2 [夏]城娘1体につき, 3 ずつ上昇/N秒毎)
    const dt = num("EffectDetailType"), dv = num("EffectDetailValue");
    let per = "";
    if (dt === 3 && num("LimitValue")) {
      // the step counts the unit effect's own trigger: seconds for the 1 s timer (type 19), else its event
      const ueType = defs.unit_effect[et]?.[0];
      const noun = ueType === 19 ? ["second", "seconds"] : ueType === 11 ? ["attack", "attacks"]
        : ueType === 12 ? ["hit taken", "hits taken"] : ueType === 13 ? ["kill", "kills"] : ["trigger", "triggers"];
      per = `, grows by that amount ${dv > 1 ? `every ${dv} ${noun[1]}` : `each ${noun[0]}`}`;
    } else if (CONDITION[dt]) {
      const c = CONDITION[dt](dv, (id) => word(`trait:${id}`, `trait ${id}`));
      per = c ? `, ${c}` : "";
    } else if (dt && defs.labels[`setdetail:${dt}`]) per = `, ${word(`setdetail:${dt}`, "")}`;
    else if (dt) { used.delete("EffectDetailType"); used.delete("EffectDetailValue"); }
    // a plain bonus on herself counts for her special attack too (250 over 100 「特殊攻撃で与えるダメージ2.5倍」)
    const [ueKind, ueActual] = defs.unit_effect[et] ?? [];
    let resolved = (ueKind === 1 && ueActual === 91 && subject === "Self" && ctx.specialBonus ? specialDamage(v, "special attack ") : null)
      ?? unitEffect(et, v);
    if (resolved == null) { resolved = `${word(key, `effect ${et}`)} ${amountFor(key, v)}`; labelFact(key, v); }
    const lim = typeof r.LimitValue === "number" ? r.LimitValue : 0;
    if (lim > 0 && ((dt === 3) || PER_COUNT.has(dt))) rowMax = lim;
    const tl = tail();
    // the side is the set's (ally / opponent set): the caller knows it, the row doesn't
    take(cap(subject), "ally", `${per}${tl}`);
    text.push(`${cap(subject)}: ${resolved}${per}${tl}`);
  }

  return finish();

  function finish(): Sentence {
    const rest: RawRow = {};
    for (const [k, v] of Object.entries(r0)) if (!used.has(k)) rest[k] = v;
    // a set value that grows on each re-apply starts at the value and climbs by it:
    // "Physical damage reduction 10%, +10% more each time it is attacked, up to 50%"
    // (reduction amounts have no "set to": "Physical damage reduction 10%, grows by that amount …")
    const grown = text.map((t) => t
      // a triggered effect with a timer is re-applied by each new trigger: the game replaces the live copy and
      // restarts its timer (FUN_00546780 -> FUN_00498840 copy / FUN_00ae8ae0 growth, then FUN_00414720 reset)
      .replace(/^(.*\b(?:each time (?:it is )?attacked|each attack(?: it makes)?|each hit(?: taken)?|each (?:enemy it defeats|enemy defeated|kill)|on hit|with its special attack)\b.*?, for [\d.]+s)(?=,|$)/i, "$1, refreshes")
      // on its own unit the giver is itself: "Self: DEF set to 50% of its Current HP"
      .replace(/^(Self: [^·]*?) of the giver's /, "$1 of its ")
      .replace(/ set to ([\d.]+%?)(.*?), grows by that amount /g, (_, n, mid) => ` ${n}${mid}, +${n} more `)
      // a signed amount (flat or %) or an unsigned % ("reduction 10%"); a bare number ("every 2s") is no amount
      .replace(/ (?:([+−])([\d.]+%?)|()([\d.]+%))([^:·]*?), grows by that amount /g,
        (_, s1, n1, s2, n2, mid) => { const s = s1 ?? s2 ?? "", n = n1 ?? n2; return ` ${s}${n}${mid}, ${s || "+"}${n} more `; })
      // a multiplier grows by its own step: ×1.01 → ×1.02 → … ("Range ×1.01, +0.01 more every 4 seconds")
      .replace(/ ×([\d.]+)([^:·]*?), grows by that amount /g, (_, n, mid) =>
        ` ×${n}${mid}, ${Number(n) >= 1 ? "+" : "−"}${fmt(Math.abs(Number(n) - 1))} more `));
    return { text: grown, evidence, rest, facts, lineWho };
  }
}

/**
 * A special attack's ability with its duration on each row. The SpecialAttack row's ActivateAbilityDuration
 * (アビリティ発動時間, ms) is how long its ability lasts: its rows carry no duration of their own, and in 30 of the
 * 31 special attacks that set it, the description's N秒間 is that value (the other has no description).
 */
export function specialAttackAbility(raw: RawRow | undefined, a: Ability | undefined): Ability | undefined {
  const ms = Number(raw?.ActivateAbilityDuration ?? 0);
  if (!a?.effects || !ms) return a;
  return { ...a, effects: a.effects.map((r) => (r.DurationInMillis || r.EffectDuration ? r : { ...r, DurationInMillis: ms })) };
}
