import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  EntityPreview, LanguageSuggest, SegmentedButtons, SettingRow, SiteShell, homeLink, routerLinks, type HubMenuGroup, type NavIconName,
} from "@altterisk/game-hub";
import { loadPreview, previewKey, querySuggest, renderPreview, searchEntries } from "./hubExtras";
import { LIST_META } from "./meta";
import { usePageMeta } from "./usePageMeta";
import { LANGS, LANG_CONFIG, hubLabels, saveLang, setLang, useLang, useT, type Lang, type UiKey } from "./i18n";

/** The one-time language line, each in the language it offers. */
const SUGGEST = {
  ja: { message: "このサイトは日本語でも表示できます。", switchTo: "日本語で表示", keep: "English のまま" },
  en: { message: "This site is also available in English.", switchTo: "Show English", keep: "日本語のまま" },
};
import { ChangelogDialog, useUnseenReleases } from "./pages/Changelog";
import { feedbackLabels } from "./feedbackLabels";
import { HOME_STILLS, stillSrc } from "./homeArt";
import { useSceneArt } from "./story";

/** The build's date: shown at the foot of Settings and sent with feedback. */
declare const __BUILD_DATE__: string | undefined;
const VERSION = typeof __BUILD_DATE__ === "string" ? __BUILD_DATE__ : undefined;

/** Set in the deploy's settings only; without it there is no feedback button. */
const FEEDBACK_URL: string | undefined = import.meta.env.VITE_FEEDBACK_URL;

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
const menuFor = (pathname: string, t: (k: UiKey) => string, lang: Lang, unseen: number): HubMenuGroup[] => GROUPS.map(([title, items]) => ({
  title: title ? t(title) : undefined,
  items: items.map(([href, key, icon]) => ({
    href, label: t(key), icon, active: isActive(pathname, href),
    ...(href === "/changelog" && unseen > 0 ? {
      badge: unseen,
      badgeLabel: lang === "ja" ? `未読の更新 ${unseen}件` : unseen === 1 ? "1 unseen update" : `${unseen} unseen updates`,
    } : {}),
  })),
}));

function LanguagePicker() {
  const t = useT();
  const lang = useLang();
  return (
    <SettingRow label={t("language")} hint={t("settingsLanguageHint")}>
      <SegmentedButtons className="lang-picker" label={t("language")} options={LANGS} selected={lang}
        onToggle={(v) => { if (v !== lang) setLang(v as Lang); }} />
    </SettingRow>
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
  const unseen = useUnseenReleases();
  // the home hero's still, blurred under the top of every page (from the checked list in homeArt.ts)
  const { data: scene } = useSceneArt();
  const still = scene ? stillSrc(scene, HOME_STILLS.hero) : null;
  const ambience = still && still.length > 1 ? { image: still[0], opacity: 0.25, position: "center 20%" } : undefined;
  const searchPages = () => searchEntries(GROUPS.flatMap(([, items]) => items.map(([href, key]): [string, string] => [href, t(key)])));
  return (
    <SiteShell
      game="oshiro"
      logo={<img src="/logo.png" alt="" />}
      renderHomeLink={homeLink(Link, "to")}
      nav={<>{NAV.map(([to, key]) => <NavLink key={to} to={to} end={to === "/"}>{t(key)}</NavLink>)}</>}
      menu={menuFor(pathname, t, lang, unseen)}
      sidebar={{ labels: hub.sidebar }}
      search={{ load: searchPages, navigate, suggest: querySuggest, labels: hub.search }}
      renderLink={renderLink}
      displayFont
      ambience={ambience}
      settings={{
        label: hub.settingsButton,
        panel: {
          ids: true,
          version: VERSION,
          labels: hub.settings,
          sections: [{ title: t("language"), children: <LanguagePicker /> }],
        },
        feedback: FEEDBACK_URL ? { endpoint: FEEDBACK_URL, site: "oshiro", labels: feedbackLabels(lang) } : undefined,
      }}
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
