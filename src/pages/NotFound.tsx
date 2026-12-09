import { Link } from "react-router-dom";
import { NotFound as HubNotFound, routerLinks } from "@altterisk/game-hub";
import { NOT_FOUND_META } from "../meta";
import { usePageMeta } from "../usePageMeta";
import { useT } from "../i18n";

const renderLink = routerLinks(Link, "to");

export default function NotFoundPage() {
  usePageMeta(NOT_FOUND_META);
  const t = useT();
  return (
    <div className="page">
      <HubNotFound renderLink={renderLink} title={t("pageNotFound")} hint={t("pageNotFoundHint")} homeLabel={t("goHome")}
        links={[{ href: "/units", label: t("navUnits") }, { href: "/equipment", label: t("navEquipment") }, { href: "/stages", label: t("navStages") }]} />
    </div>
  );
}
