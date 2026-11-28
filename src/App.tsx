import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { SegmentedButtons, SiteShell, homeLink, routerLinks } from "@altterisk/game-hub";
import { LIST_META } from "./meta";
import { usePageMeta } from "./usePageMeta";
import { LANGS, hubLabels, setLang, useLang, useT, type Lang, type UiKey } from "./i18n";
import { ChangelogDialog } from "./pages/Changelog";

const renderLink = routerLinks(Link, "to");

/** The site's sections, shown as the bar's nav row and, on phones, as the menu drawer. */
const NAV: [string, UiKey][] = [
  ["/", "navHome"], ["/units", "navUnits"], ["/buffs", "navBuffs"], ["/team", "navTeam"], ["/collection", "navCollection"],
  ["/equipment", "navEquipment"], ["/stages", "navStages"], ["/story", "navStory"], ["/lord", "navLords"], ["/changelog", "navChangelog"],
];
const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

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
  return (
    <SiteShell
      game="oshiro"
      logo={<img src="/logo.png" alt="" />}
      renderHomeLink={homeLink(Link, "to")}
      nav={<>{NAV.map(([to, key]) => <NavLink key={to} to={to} end={to === "/"}>{t(key)}</NavLink>)}</>}
      menu={[{ items: NAV.map(([href, key]) => ({ href, label: t(key), active: isActive(pathname, href) })) }]}
      renderLink={renderLink}
      actions={<LanguagePicker />}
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
    </SiteShell>
  );
}
