import type { UnitDotInfo } from "./unitDot";
// Shapes of the JSON.

export interface UnitIndexEntry {
  id: number;
  name: string;
  /** English name; null when not translated. */
  name_en?: string | null;
  ruby: string | null;
  rarity: number;
  weapon: number | null;
  region: number | null;
  category: number;
  traits: number[] | null;
  cost: number | null;
  face: number | null;
  npc: boolean | null;
  dup_of: number | null;
  /** This entry is the card #N turns into while its stratagem is active. */
  transform_of: number | null;
  card_type: number;
  /** Card.GrowUpID: castle (terrain) type, InstallationCastleTypeLimit numbering. */
  terrain: number | null;
  /** Card.MaxRenovationCount: 0 none, 1 改壱, 2 改弐. */
  renovation: number;
  /** Class.AttackType: placeable on melee (近接) spots, ranged (遠隔) spots, or both. */
  placement?: Placement | null;
  /** Class.ShipLocationPlaceable: can also be placed on water (水上) spots. */
  water?: boolean | null;
  /** general ability class-ability row 6/13: can be placed on boat (舟) spots, a stage gimmick. */
  boat?: boolean | null;
  /** voice actor credit (VoiceActor.atb, 「声：」 dropped); shared credits joined with ＆ */
  va?: string | null;
  /** its romanized form, when known */
  va_en?: string | null;
}

export type Placement = "melee" | "ranged" | "both";

export interface TraitInfo {
  /** Shared [prefix] of the carriers' names; null when they share none. */
  label: string | null;
  count: number;
  examples: string[];
}

export interface Meta {
  generated: string;
  source_md5: string | null;
  weapons: Record<string, string>;
  regions: Record<string, string>;
  rarities: Record<string, string>;
  categories: Record<string, string>;
  traits: Record<string, TraitInfo>;
  /** types: single-type names (1 平城 ...); parts: terrain word -> every type that includes it. */
  terrain?: { types: Record<string, string>; parts: Record<string, number[]> };
}

export type RawRow = Record<string, string | number>;

/** An on-defeat row's DefeatedFieldEffect and the Missile it fires (its Param1). */
export interface FieldLink {
  field_id: number;
  field: RawRow;
  missile: RawRow;
  /** the field's continuation rows: more missiles fired in the same field */
  more?: { field: RawRow; missile: RawRow; effect?: EnchantEffect | null }[];
  /** equal rows of one field fired one after another (fieldShots) */
  times?: number;
}

export interface Ability {
  id: number;
  name?: string;
  description?: string;
  effects?: RawRow[];
  /** Keyed by index into effects. */
  field_links?: Record<string, FieldLink>;
  missing?: boolean;
  /** abilities its class-ability 6/7 rows activate, by AbilityID */
  activates?: Record<string, Ability>;
}

export interface EnchantEffect {
  id: number;
  row: RawRow;
  /** EnchantEffect.SpecialAttackID: the special attack the stratagem fires */
  special_attack?: SpecialAttack;
  AllyEffectSetID?: RawRow[];
  OpponentEffectSetID?: RawRow[];
}

export interface Stratagem {
  id: number;
  name?: string;
  description?: string;
  ki?: number;
  cooldown?: number;
  stock?: number | null;
  guide?: string | null;
  raw?: RawRow;
  effect?: EnchantEffect;
  set_member?: boolean;
  /** The stratagem turns the unit into its transformed card. */
  transform?: boolean;
  /** GimmickType 2: the 伏兵 unit it places. */
  token?: { token_id: number; card_id: number; name: string; config: RawRow; ability?: Ability; general_ability?: Ability };
  /** GimmickType 3: the area effect it creates. */
  field?: FieldLink;
  /** GimmickType 4: the placement spot it changes (LocationEffect) and what its occupant gets (PlacementEffect). */
  placement?: { location_id: number; location: RawRow; effects: RawRow[] };
  missing?: boolean;
}

export interface SpecialAttack {
  id: number;
  raw?: RawRow;
  ability?: Ability;
  missing?: boolean;
  /** stronger versions at higher stock (SpecialAttack continuation rows, Grade 1 / 2) */
  grades?: { grade: number; raw: RawRow; ability?: Ability }[];
}

export interface Form {
  tier: number;
  label: string;
  ability?: Ability;
  organized?: Ability;
  possessed?: Ability;
  always?: Ability;
  quest?: Ability;
  defeated?: Ability;
  stratagems?: Stratagem[];
  special_attack?: SpecialAttack;
}

export interface Potential {
  name: string;
  limit_break: number;
  description: string;
  raw: RawRow;
}

export interface SpecialAbility {
  id: number;
  name?: string;
  description?: string;
  ki?: number | null;
  duration?: number | null;
  reuse?: number | null;
  deploy_wait?: number | null;
  raw?: RawRow;
  sub_ability?: Ability;
  /** SwitchSubClass specials: [main weapon, sub-class weapon]. */
  switch?: [string | null, string | null];
  missing?: boolean;
}

export interface ClassBlock {
  class_id: number;
  weapon: { type: number | null; name: string | null };
  class_ability: Ability | null;
  class: RawRow;
}

export interface Transformed {
  id: number;
  name: string;
  main_class: ClassBlock | null;
  sub_class?: ClassBlock | null;
  ability?: Ability | null;
  /** the twin's renovated specialties (Renovation{n}AbilityID) */
  ability_tiers?: { tier: number; label: string; ability: Ability | null }[];
  general_ability?: Ability | null;
  special_ability?: SpecialAbility | null;
  /** the twin's own special attack / stratagems / moving attack, where they differ from the base card's */
  special_attack?: UnitDetail["forms"][number]["special_attack"];
  stratagems?: Stratagem[];
  before_attack?: Ability | null;
  moving_attack?: UnitDetail["moving_attack"];
  weapon_shots?: number[];
  weapon_motions?: number[];
  weapon_aura?: boolean;
  weapon_heal?: boolean;
}

export interface UnitDetail {
  id: number;
  name: string;
  name_en?: string | null;
  ruby: string | null;
  rarity: number;
  card_type: number;
  npc: boolean;
  dup_of: number | null;
  depends_on: number | null;
  category: number;
  region: number | null;
  /** Card.GrowUpID: castle (terrain) type. */
  terrain: number | null;
  placement: Placement | null;
  water: boolean;
  boat: boolean;
  traits: number[];
  face: number | null;
  skins: number[];
  weapon: { type: number | null; name: string | null; description: string; battle_description: string };
  class: RawRow | null;
  corrections: { hp: number; atk: number; def: number; regen: number };
  class_ability: Ability | null;
  potential: Potential[];
  sub_class: ClassBlock | null;
  forms: Form[];
  special_ability: SpecialAbility | null;
  transform_of: number | null;
  transform_into: Transformed | null;
  general_ability: Ability | null;
  before_attack: Ability | null;
  /** missiles her own weapons fire (Weapon.MissileID / SpreadMissileID / MissileSet members) */
  weapon_shots?: number[] | null;
  /** her weapons' attack motions (Weapon.MotionSetID -> WeaponMotionSet.AttackMotion) */
  weapon_motions?: number[] | null;
  /** her weapon is a constant aura (bells, umbrellas): its motion's shots are pulses, not hits */
  weapon_aura?: boolean;
  /** shots per attack of a unit with no weapon (an ambush unit's own motion) */
  attack_shots?: number | null;
  /** WeaponType.Heal: her shots heal allies */
  weapon_heal?: boolean | null;
  moving_attack: { id: number; raw?: RawRow; ability?: Ability; missing?: boolean } | null;
  one_time_reactive: RawRow | null;
  dedicated_weapon: { id: number; name: string; description: string } | null;
  max_renovation: number;
  /** battle sprite: sheet id, her class's motions per animation kind, her 改弐 sheet */
  dot?: UnitDotInfo | null;
  voice_actor: string | null;
  voice_actor_en?: string | null;
  flavor: string[];
  introduction: string | null;
  welcome: string | null;
  raw: RawRow;
}

/** Who a group possession ability (所持) buffs: any listed value matches (public/data/possessions.json). */
export interface PossessionRule {
  weapon?: number[];
  region?: number[];
  trait?: number[];
  /** Card.GrowUpID values (InstallationCastleTypeLimit numbering) */
  terrain?: number[];
  /** the target's Japanese name (石弓城娘, 地獄を含む城) */
  jp?: string;
}

/** One castle girl's possession ability at one renovation tier, aimed at a group of castle girls. */
export interface PossessionSource {
  u: number;
  t: number;
  id: number;
  name?: string;
  desc?: string;
  /** AbilityTargetType codes, keys of PossessionData.rules */
  targets: number[];
  effects: RawRow[];
}

export interface PossessionData {
  rules: Record<string, PossessionRule>;
  sources: PossessionSource[];
}
