import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { EntityPreview, LanguageSuggest, SegmentedButtons, SiteShell, homeLink, routerLinks, type HubMenuGroup, type NavIconName } from "@altterisk/game-hub";
import { loadPreview, previewKey, querySuggest, renderPreview, searchEntries } from "./hubExtras";
import { LIST_META } from "./meta";
import { usePageMeta } from "./usePageMeta";
import { LANGS, LANG_CONFIG, hubLabels, saveLang, setLang, useLang, useT, type Lang, type UiKey } from "./i18n";

/** The one-time language line, each in the language it offers. */
const SUGGEST = {
  ja: { message: "このサイトは日本語でも表示できます。", switchTo: "日本語で表示", keep: "English のまま" },
  en: { message: "This site is also available in English.", switchTo: "Show English", keep: "日本語のまま" },
};
import { ChangelogDialog } from "./pages/Changelog";

const renderLink = routerLinks(Link, "to");

/** The site's sections, shown as the bar's nav row and, on phones, as the menu drawer. */
const NAV: [string, UiKey][] = [
  ["/", "navHome"], ["/units", "navUnits"], ["/buffs", "navBuffs"], ["/team", "navTeam"], ["/collection", "navCollection"],
  ["/equipment", "navEquipment"], ["/stages", "navStages"], ["/story", "navStory"], ["/lord", "navLords"], ["/changelog", "navChangelog"],
];
const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

/** The sidebar (1280px and wider) and the phone drawer: every page, grouped by what it holds, each with an icon. */
const GROUPS: [title: UiKey | null, items: [href: string, label: UiKey, icon: NavIconName][]][] = [
  [null, [["/", "navHome", "home"]]],
  ["navGroupDatabase", [
    ["/units", "navUnits", "units"], ["/equipment", "navEquipment", "equipment"], ["/stages", "navStages", "stages"],
    ["/story", "navStory", "story"], ["/lord", "navLords", "prince"],
  ]],
  ["navGroupTools", [["/buffs", "navBuffs", "buffs"], ["/team", "navTeam", "team"], ["/collection", "navCollection", "collection"]]],
  ["navGroupSite", [["/changelog", "navChangelog", "changelog"]]],
];
const menuFor = (pathname: string, t: (k: UiKey) => string): HubMenuGroup[] => GROUPS.map(([title, items]) => ({
  title: title ? t(title) : undefined,
  items: items.map(([href, key, icon]) => ({ href, label: t(key), icon, active: isActive(pathname, href) })),
}));

function LanguagePicker() {
  const t = useT();
  const lang = useLang();
  return (
    <SegmentedButtons className="lang-picker" label={t("language")} options={LANGS} selected={lang}
      onToggle={(v) => setLang(v as Lang)} />
  );
}

export default function App() {
  // list pages here; detail pages and NotFound call usePageMeta themselves
  const { pathname } = useLocation();
  usePageMeta(LIST_META[pathname.replace(/\/$/, "")] ?? null);
  const lang = useLang();
  const t = useT();
  const hub = hubLabels(lang);
  const navigate = useNavigate();
  const searchPages = () => searchEntries(GROUPS.flatMap(([, items]) => items.map(([href, key]): [string, string] => [href, t(key)])));
  return (
    <SiteShell
      game="oshiro"
      logo={<img src="/logo.png" alt="" />}
      renderHomeLink={homeLink(Link, "to")}
      nav={<>{NAV.map(([to, key]) => <NavLink key={to} to={to} end={to === "/"}>{t(key)}</NavLink>)}</>}
      menu={menuFor(pathname, t)}
      sidebar={{ labels: hub.sidebar }}
      search={{ load: searchPages, navigate, suggest: querySuggest, labels: hub.search }}
      renderLink={renderLink}
      actions={<LanguagePicker />}
      belowBar={<LanguageSuggest config={LANG_CONFIG} current={lang} labels={SUGGEST} onSwitch={setLang} onKeep={saveLang} />}
      barLabels={hub.bar}
      errorLabels={hub.error}
      skipLabel={hub.skip}
      footer={{
        links: [
          { label: t("footerSource"), href: "https://github.com/Altterisk/Oshiro-Database" },
          { label: t("footerPortfolio"), href: "https://altterisk.github.io/portfolio/" },
          { label: "Ko-fi", href: "https://ko-fi.com/altterisk" },
        ],
        labels: hub.footer,
      }}
      resetKey={pathname}
      contained={false}
    >
      {/* keyed by language: pages and their memoised option lists rebuild in the new language */}
      <Outlet key={lang} />
      <ChangelogDialog />
      <EntityPreview match={previewKey} load={loadPreview} render={renderPreview} loadingLabel={lang === "ja" ? "読み込み中…" : undefined} />
    </SiteShell>
  );
}
