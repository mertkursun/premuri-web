import { useTranslation } from "react-i18next";
import { ROUTES } from "../../config/site";
import { LANGS, type Lang } from "../../i18n";
import { Link } from "../../router/Link";
import Logo from "../ui/Logo";
import StoreBadge from "../ui/StoreBadge";
import "./Nav.css";

/** Floating glass nav: logo, TR/EN toggle, store badge. Fixed, readable over any sky. */
export default function Nav() {
  const { t, i18n } = useTranslation();
  const current: Lang = i18n.language === "en" ? "en" : "tr";
  return (
    <header className="nav">
      <div className="nav__bar">
        <Link to={ROUTES.home} className="nav__logo" aria-label={t("nav.home")}>
          <Logo size={26} />
        </Link>
        <div className="nav__right">
          <div className="nav__lang" role="group" aria-label={t("nav.language")}>
            {LANGS.map((lang) => (
              <button
                key={lang}
                type="button"
                className="nav__langbtn"
                aria-pressed={lang === current}
                onClick={() => void i18n.changeLanguage(lang)}
              >
                {lang.toUpperCase()}
              </button>
            ))}
          </div>
          <span className="nav__store nav__store--full"><StoreBadge tone="light" /></span>
          <span className="nav__store nav__store--icon"><StoreBadge tone="light" isCompact /></span>
        </div>
      </div>
    </header>
  );
}
