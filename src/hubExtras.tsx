// Quick search entries and link hover cards for the hub shell (SiteShell search, EntityPreview).
import { PreviewCard, compileQuery, querySuggest as hubQuerySuggest, type SearchEntry } from "@altterisk/game-hub";
import { altName, iconUrl, loadData, nameOf, rarityLabel, regionLabel, terrainLabel, useUnits, weaponLabel, type AddedData } from "./data";
import { loadBuffData, type BuffData } from "./buffData";
import { namesHidden, needsBuffs, unitQuerySpec } from "./unitQuery";
import { useEffectDefs } from "./effects";
import { WeaponFigure } from "./weaponFigure";
import { castleTypeIcon } from "./filterIcons";
import { text, getLang, type UiKey } from "./i18n";
import type { StageEntry } from "./stages";
import type { Meta, UnitIndexEntry } from "./types";
import { weaponDotUrl, weaponIconUrl, type Weapon, type WeaponData } from "./weapons";
import { PeopleChips, useEffectSummary, useStatText, weaponPeople, weaponTypeName } from "./weaponParts";

const units = () => loadData<UnitIndexEntry[]>("units");
const meta = () => loadData<Meta>("meta");
const weapons = () => loadData<WeaponData>("weapons");
const t = (key: UiKey) => text(getLang(), key);
const text_ = (key: UiKey, vars: Record<string, string | number>) => text(getLang(), key, vars);

const listed = (u: UnitIndexEntry) => !u.npc && !u.dup_of && !u.transform_of;

/** Every castle girl, piece of equipment and stage by name (English and Japanese), plus the site's pages. */
export async function searchEntries(pages: [href: string, label: string][]): Promise<SearchEntry[]> {
  const [us, ws, ss] = await Promise.all([units(), weapons(), loadData<StageEntry[]>("stages")]);
  const out: SearchEntry[] = pages.map(([href, name]) => ({ name, href, kind: t("searchPage") }));
  for (const u of us) {
    if (!listed(u)) continue;
    const alt = [altName(u), u.ruby ?? "", String(u.id)].filter(Boolean);
    out.push({ name: nameOf(u), alt, kind: t("searchUnit"), href: `/units/${u.id}`, icon: u.face ? iconUrl(u.face) : undefined });
  }
  for (const w of ws.weapons) {
    if (w.kind !== 0) continue;
    out.push({
      name: nameOf(w) || `#${w.id}`, alt: [altName(w)].filter(Boolean), kind: t("searchWeapon"), href: `/equipment/${w.id}`,
      icon: w.dot ? weaponDotUrl(w.dot) : weaponIconUrl(w.type),
    });
  }
  const seen = new Set<string>();
  for (const s of ss) {
    if (!s.name || seen.has(s.name)) continue;
    seen.add(s.name);
    out.push({ name: s.name, alt: [String(s.id)], kind: t("searchStage"), href: `/stages/${s.id}` });
  }
  return out;
}

const SUGGEST_UNITS = 30;

/** A keyword query (w:bow r>=6): one entry that opens the castle girl list with it, then the girls it matches, newest
 *  first. buffs.json loads only for an effect term; the search box shows "loading" until then. */
export async function querySuggest(text: string): Promise<SearchEntry[]> {
  if (!/[:=<>]/.test(text)) return [];
  const [m, added] = await Promise.all([meta(), loadData<AddedData>("added")]);
  const reveal = namesHidden(text);
  const date = (u: UnitIndexEntry) => added.units[String(u.id)] ?? "";
  return hubQuerySuggest(text, {
    items: units,
    compile: (q, all, buffs: BuffData | null) => compileQuery(q, unitQuerySpec(all, { meta: m, added: added.units, buffs })),
    load: (probe) => (needsBuffs(probe.fields) ? loadBuffData() : Promise.resolve(null)),
    include: (u) => reveal || listed(u),
    sort: (a, b) => date(b).localeCompare(date(a)) || b.id - a.id,
    limit: SUGGEST_UNITS,
    list: (n, label) => ({ name: text_("searchAllUnits", { n: n.toLocaleString(), label }), kind: t("searchUnitList"), href: `/units?q=${encodeURIComponent(text)}` }),
    entry: (u) => ({ name: nameOf(u), alt: [altName(u)].filter(Boolean), kind: t("searchUnit"), href: `/units/${u.id}`, icon: u.face ? iconUrl(u.face) : undefined }),
  });
}

/** /units/3167 -> "u:3167", /equipment/4073 -> "w:4073"; everything else gets no card. */
export function previewKey(url: URL): string | null {
  const m = url.pathname.match(/^\/(units|equipment)\/(\d+)\/?$/);
  return m ? `${m[1] === "units" ? "u" : "w"}:${m[2]}` : null;
}

export type Preview =
  | { kind: "u"; u: UnitIndexEntry; meta: Meta }
  | { kind: "w"; w: Weapon; data: WeaponData };

export async function loadPreview(key: string): Promise<Preview | null> {
  const [kind, raw] = key.split(":");
  const id = Number(raw);
  if (kind === "u") {
    const [us, m] = await Promise.all([units(), meta()]);
    const u = us.find((x) => x.id === id);
    return u ? { kind: "u", u, meta: m } : null;
  }
  const data = await weapons();
  const w = data.weapons.find((x) => x.id === id);
  return w ? { kind: "w", w, data } : null;
}

export function renderPreview(p: Preview) {
  return p.kind === "u" ? <UnitPreview u={p.u} meta={p.meta} /> : <WeaponPreview w={p.w} data={p.data} />;
}

function UnitPreview({ u, meta: m }: { u: UnitIndexEntry; meta: Meta }) {
  return (
    <PreviewCard
      art={u.face ? <img src={iconUrl(u.face)} alt="" width={56} height={56} /> : undefined}
      title={nameOf(u)}
      subtitle={[altName(u), `#${u.id}`].filter(Boolean).join(" · ")}
      facts={[
        [t("previewRarity"), rarityLabel(m, u.rarity)],
        [t("previewWeapon"), u.weapon != null ? <span className="oshiro-preview-type"><img src={weaponIconUrl(u.weapon)} alt="" width={18} height={18} />{weaponLabel(m, u.weapon)}</span> : "—"],
        [t("previewTerrain"), u.terrain ? <span className="oshiro-preview-type"><img src={castleTypeIcon(u.terrain)} alt="" width={18} height={18} />{terrainLabel(m, u.terrain)}</span> : "—"],
        [t("previewRegion"), regionLabel(m, u.region)],
        [t("previewCost"), u.cost ?? "—"],
      ]}
    />
  );
}

function WeaponPreview({ w, data }: { w: Weapon; data: WeaponData }) {
  const statText = useStatText();
  const { data: defs } = useEffectDefs();
  const effects = useEffectSummary(defs);
  const { data: list } = useUnits();
  const units = new Map((list ?? []).map((u) => [u.id, u]));
  const people = weaponPeople(w, units);
  const stats = statText(w.stats);
  const bonus = w.special ? statText(w.special.stats) : [];
  return (
    <PreviewCard
      art={<WeaponFigure id={w.id} dot={w.dot} type={w.type} size={56} />}
      title={nameOf(w) || `#${w.id}`}
      subtitle={[altName(w), `#${w.id}`].filter(Boolean).join(" · ")}
      badges={<span className="oshiro-preview-type"><img src={weaponIconUrl(w.type)} alt="" width={18} height={18} />{weaponTypeName(data, w.type)} · ★{w.rarity}</span>}
      note={(
        <>
          {stats.length > 0 && <div className="oshiro-preview-stats">{stats.join(" · ")}</div>}
          {effects(w.ability, 3).map((e, i) => <div key={i}>{e}</div>)}
          {people.from.length > 0 && <div><PeopleChips label={t("weaponFrom")} people={people.from} iconUrl={iconUrl} /></div>}
          {people.bonus.length > 0 && (
            <div>
              <PeopleChips label={t("weaponBonusFor")} people={people.bonus} iconUrl={iconUrl} />
              {bonus.length > 0 && <span className="oshiro-preview-bonus"> {bonus.join(" · ")}</span>}
            </div>
          )}
        </>
      )}
    />
  );
}
