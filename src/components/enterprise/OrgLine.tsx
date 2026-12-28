import { ArrowRight, Building2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ROUTES } from "../../config/site";
import { useMedia } from "../../hooks/useMedia";
import { Link } from "../../router/Link";
import "./OrgLine.css";

/** Where the hub has a free line for it: in the flow of narrow screens, and on wide ones tall enough to keep it clear of the map's arrow. */
const FITS_IN_HUB = "(max-width: 900px), (min-height: 870px)";

/**
 * One line that sends organisations to their own pages. It is asked for in two places and drawn in one: inside the hub where that has
 * room, otherwise right under it, over the strip where the sea turns into the night.
 */
export default function OrgLine({ place }: { place: "hub" | "under" }) {
  const { t } = useTranslation("home");
  const isInHub = useMedia(FITS_IN_HUB);
  if (isInHub !== (place === "hub")) return null;
  return (
    <div className="orglinewrap" data-place={place}>
      <Link to={ROUTES.enterprise} className="orgline">
        <Building2 size={18} aria-hidden="true" />
        <span>{t("org.line.question")} <strong>{t("org.line.link")}<ArrowRight size={16} aria-hidden="true" /></strong></span>
      </Link>
    </div>
  );
}
