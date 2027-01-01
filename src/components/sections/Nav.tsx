import { ArrowDownToLine, ArrowLeft, Building2, User } from "lucide-react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { typeOfPath } from "../../config/enterprise";
import { ENTERPRISE_PATHS, ROUTES } from "../../config/site";
import { LANGS, type Lang } from "../../i18n";
import { Link } from "../../router/Link";
import { closeStory, usePath } from "../../router/history";
import { exitMap, useExitLocked } from "../hub/mapExit";
import Logo from "../ui/Logo";
import "./Nav.css";

const SCROLLED_AFTER = 24;
const LOGO_TEXT_SIZE = 26;
const LOGO_MARK_SIZE = 32;

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => unknown };

/**
 * Floating glass nav: logo (to the map hub) and the TR/EN toggle; on other pages also a way back to the map. While one of the
 * map's stories is open, also the way out of the map: down to the sections under it.
 * The home page links to organisations; their pages link back to individuals instead (an icon on small phones).
 * Tightens on scroll and draws page progress on the home page.
 */
export default function Nav({ hasStory }: { hasStory: boolean }) {
  const { t, i18n } = useTranslation(["common", "areas"]);
  const current: Lang = i18n.language === "en" ? "en" : "tr";
  const path = usePath();
  const isHome = path === ROUTES.home;
  const orgPage = ENTERPRISE_PATHS.includes(path) || typeOfPath(path) !== null;
  const isReduced = useReducedMotion();
  const [isScrolled, setIsScrolled] = useState(false);
  const { scrollY, scrollYProgress } = useScroll();
  const isExitLocked = useExitLocked();
  useMotionValueEvent(scrollY, "change", (y) => {
    setIsScrolled(y > SCROLLED_AFTER);
  });
  /* Only inside a story: on the hub the page simply scrolls on to the sections under the map. */
  const hasExit = isHome && hasStory;

  /** Cross-fades the whole page when the language flips (View Transitions); plain swap elsewhere. */
  const switchLang = (lang: Lang) => {
    const doc = document as ViewTransitionDocument;
    const swap = () => flushSync(() => void i18n.changeLanguage(lang));
    if (isReduced || !doc.startViewTransition || lang === current) void i18n.changeLanguage(lang);
    else doc.startViewTransition(swap);
  };
  /** On the home page the logo never navigates: it leaves an open story, otherwise it returns to the top. */
  const goTop = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!isHome) return;
    event.preventDefault();
    if (hasStory) closeStory();
    else window.scrollTo({ top: 0, behavior: isReduced ? "auto" : "smooth" });
  };
  return (
    <header className="nav">
      <div className={isScrolled ? "nav__bar is-scrolled" : "nav__bar"} data-exit={hasExit} data-org={orgPage}>
        <Link to={ROUTES.home} className="nav__logo" aria-label={t("nav.home")} onClick={goTop}>
          <Logo size={LOGO_TEXT_SIZE} markSize={LOGO_MARK_SIZE} />
        </Link>
        {isHome || orgPage ? null : (
          <Link to={ROUTES.home} className="nav__back" aria-label={t("areas:hub.backAria")}>
            <ArrowLeft size={16} aria-hidden="true" />
            {t("areas:hub.back")}
          </Link>
        )}
        <div className="nav__right">
          {hasExit ? (
            <button type="button" className="nav__exit" aria-label={t("areas:hub.exitAria")} aria-disabled={isExitLocked} onClick={exitMap}>
              {t("areas:hub.exit")}
              <ArrowDownToLine size={15} aria-hidden="true" />
            </button>
          ) : null}
          {orgPage ? (
            /* On the organisations' pages the same place leads back to the site for people. */
            <Link to={ROUTES.home} className="nav__org">
              <User size={18} aria-hidden="true" />
              <span>{t("nav.personal")}</span>
            </Link>
          ) : isHome ? (
            <Link to={ROUTES.enterprise} className="nav__org">
              <Building2 size={18} aria-hidden="true" />
              <span>{t("nav.enterprise")}</span>
            </Link>
          ) : null}
          <div className="nav__lang" role="group" aria-label={t("nav.language")}>
            {LANGS.map((lang) => (
              <button key={lang} type="button" className="nav__langbtn" aria-pressed={lang === current} data-track={lang === current ? undefined : "language_switch"} data-track-language={lang} onClick={() => switchLang(lang)}>
                {lang.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        {isHome && !hasStory && !isReduced ? <motion.span className="nav__progress" style={{ scaleX: scrollYProgress }} aria-hidden="true" /> : null}
      </div>
    </header>
  );
}
