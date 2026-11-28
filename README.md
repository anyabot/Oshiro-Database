# Oshiro Database

_(castle girl viewer)_ — live at [oshiro.altterisk.cc](https://oshiro.altterisk.cc)

A React (Vite) frontend for **Shiro Project:RE** (御城プロジェクト:RE / 城プロRE). It shows every castle
girl: rarity, weapon type, region, traits, class stats, specialty (特技), formation specialty (編成特技),
stratagems (計略) per renovation tier (未改築 / 改壱 / 改弐), class ability, potential, special abilities,
dedicated weapon and profile text. Effect mechanics that are not decoded yet are shown as raw table
fields, never guessed.

List pages keep their search, filters and page in the URL, so back/forward and shared links restore the
same view (`?page=` counts from 0). The castle girl list shows the newest first, by the `added.json`
date; the same date falls back to the higher ID and undated entries come last. `?sort=id` keeps game ID
order.

## Data

All data lives under `public/`:

- `public/data/units.json` — slim card list; `public/data/unit/<id>.json` — one full card, loaded on demand
- `public/data/meta.json` — label tables (weapon types, regions, rarities, categories, traits) taken from the game's own text tables
- `public/unit-icon/<id>.webp` — 120×120 face icons
- `public/token-icon/<card>.webp` — ambush unit (伏兵) battle sprites, one standing frame each

Placement is the main class's `Class.AttackType` (1 近接 melee spots, 100 遠隔 ranged, 1001 both: the
投剣/鞭/陣貝/軍船 classes whose texts say 近接・遠隔双方); `Class.ShipLocationPlaceable` adds water (水上) spots.
A switch weapon (sub class) can differ (織田信長 / 徳川家康 switch melee → ranged): the unit page shows it there.

Terrain (平 Plain / 平山 Hill / 山 Mountain / 水 Water / 地獄 Hell) is `Card.GrowUpID` (巨大化種別);
`InstallationCastleTypeLimit.atb` names the types and lists, per terrain, every type that includes it
(`平を含む城` …), so dual-terrain castles (平/水城) match each of their terrains in the filter.

Trait (`Tokusei`) values have no name table in the game data. Where most of a trait's carriers share a
name prefix (`[夏]`, `[正月]`…), that prefix is used as its label; the others show as `特性 <id>`.

## Home page

`/` shows the running limited-time events with each event's featured girls, the game's home-screen
banners, and the newest castle girls and equipment.

- `public/data/home.json` — `Banner.atb` rows in carousel order; a banner hides once its `DateText`
  ("11/17 メンテナンスまで") has passed.
- `public/data/added.json` — when each castle girl and piece of equipment first appeared.

## Buff ranking

`/buffs` ranks who gives the biggest effect per stat (ATK %, range, damage taken, enemy DEF…), split by
source (特技, 編成特技, 計略, class ability, equipment abilities…), with receiver, renovation and rarity
filters. `public/data/buffs.json` is built from the same effect describer the castle girl pages use.
"Set to" values rank as their own kind ("Targets = 2"); a stat set to 0 ranks as −100%. Effects with no
stat (ailments, immunities, knockback, attack properties, cover…) rank by duration; counters, evasion,
barriers and extra damage rank by their amount.

`public/data/possessions.json` lists every possession ability (所持) aimed at a group of castle girls
(weapon type, region, trait or terrain); each castle girl's page lists the ones that buff her.

## Team builder and collection

`/collection` tracks which castle girls the viewer owns and the renovation reached (browser storage;
backup code / file), and can be filled from screenshots of the in-game list (城娘確認): `src/iconMatch.ts`
finds the icon grid, matches each icon against `public/data/icon_hashes.json`, and reads the 改 / 改弐
badge for the renovation.

`/team` picks a castle girl to buff and ranks who to add to her formation: offensive or defensive buffs
that reach her, new effects first, then by the share of each effect's new total (`src/team.ts`). Who a
row reaches comes from `public/data/reach.json`: each receiver text ("All Water castle girls", "Melee
castle girls in the formation") parsed by `src/reach.ts` into a rule.

## Card art (image repos)

Full card art is too big for this repo, so it lives in separate public GitHub repos served by jsDelivr:

| Repo | Contents |
|---|---|
| [oshiro-img-0](https://github.com/Altterisk/oshiro-img-0) | cards 1-729 |
| [oshiro-img-1](https://github.com/Altterisk/oshiro-img-1) | cards 730-9055 |
| [oshiro-img-2](https://github.com/Altterisk/oshiro-img-2) | cards 9056+, part of the renovation art, and `scene/` (story pictures) |
| [oshiro-img-3](https://github.com/Altterisk/oshiro-img-3) | the rest of the renovation art and every new card |

URL: `https://cdn.jsdelivr.net/gh/Altterisk/oshiro-img-<bucket>@main/art/<CardID>_<n>.webp`, faces
`<CardID>_<n>f<k>.webp`. `public/data/art.json` gives each card's bucket, images `[n, width, height]`,
face rectangles, and `reno` (renovation card -> [base card, tier]).

- Images per card: 0 main art, 1 and 2 the cut-ins, 3 the full-body outfit, plus up to 3 expression
  faces drawn over the art.
- Renovations: `Card<id+1000>` is 改壱 and `Card<id+2000>` 改弐 of card `<id>`. Only images that differ
  from the base card's same slot are kept; the site falls back to the base for the rest.

## Story

`/story` lists every story scene the game ships, and every scene plays in a scene player that redraws
the game's own script: background (or a stage map), the standing character with its scripted expression
face, and the talk window. Scenes: quest stories (before / after the battle), event prologues and
epilogues, seasonal skits, and each castle girl's three bond stories. Data: `public/data/story/`.

## Stages and deliberations

`/stages` lists every stage, with Hell (閻魔 Enma, ヘル Hel, オシリス Osiris), Abyss (深淵) and Bushin (武神)
stages grouped. A stage page shows its enemies with stats × the stage multipliers (攻撃/耐久/防御補正), their
abilities, attacks and damage over time, the spawn order, and the deliberations (審議) as toggles that are
applied to each enemy they target. Stages are grouped by event (past events too); past events' stages
have no names, multipliers or Ki.

## Effects

Each effect row is shown as a sentence ("Castle girls in range: ATK +20%, doesn't stack, for 10s"), built
only from the row's fields and the game's own name tables and column names. Where the game gives no name,
the row falls back to words found in the ability descriptions, and those lines are marked `?` (hover for
the evidence). Codes without enough evidence show as raw ids. Each effect line expands to the raw fields
it did not use.

## Build

```sh
npm install
npm run build    # static build into dist/
```

The top bar, game switcher, footer, components and colour tokens come from the shared
`@altterisk/game-hub` package; `npm run lint:design` checks the site against its design contract.

## License

AGPL-3.0-or-later. Game data and images belong to their rights holders.
