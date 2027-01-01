import { useTranslation } from "react-i18next";
import { reopenConsent } from "../../analytics/consent";
import { isAnalyticsAvailable } from "../../analytics/gtag";
import { ROUTES } from "../../config/site";
import { Link } from "../../router/Link";
import Logo from "../ui/Logo";
import "./Footer.css";

const LINKS = [
  ["enterprise", ROUTES.enterprise],
  ["privacy", ROUTES.privacy],
  ["terms", ROUTES.terms],
  ["kvkk", ROUTES.kvkk],
  ["support", ROUTES.support],
  ["deleteAccount", ROUTES.deleteAccount],
] as const;

const YEAR = new Date().getFullYear();

export default function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="foot">
      <div className="wrap foot__inner">
        <div className="foot__brand">
          <Logo size={28} />
          <p>{t("footer.tagline")}</p>
        </div>
        <nav aria-label={t("footer.label")}>
          <ul>
            {LINKS.map(([key, to]) => (
              <li key={key}><Link to={to}>{t(`footer.${key}`)}</Link></li>
            ))}
            {/* The way back to the analytics question; absent where analytics is not configured. */}
            {isAnalyticsAvailable() ? <li><button type="button" className="foot__cookies" onClick={reopenConsent}>{t("footer.cookies")}</button></li> : null}
          </ul>
        </nav>
      </div>
      <div className="wrap foot__small">
        <p>{t("footer.disclaimer")}</p>
        <p>© {YEAR} Premuri</p>
      </div>
    </footer>
  );
}
