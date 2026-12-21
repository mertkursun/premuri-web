import { ArrowDownToLine, ArrowLeft } from "lucide-react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { ROUTES } from "../../config/site";
import { LANGS, type Lang } from "../../i18n";
import { Link } from "../../router/Link";
import { closeStory, usePath } from "../../router/history";
import { exitMap, useExitLocked } from "../hub/mapExit";
import Logo from "../ui/Logo";
import "./Nav.css";

const SCROLLED_AFTER = 24;
/** Id of the first section under the map, and how far up the viewport it must come before the visitor counts as past the map. */
const AFTER_MAP_ID = "more";
const PAST_MAP_AT = 0.5;
const LOGO_TEXT_SIZE = 26;
const LOGO_MARK_SIZE = 32;

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => unknown };

/**
 * Floating glass nav: logo (to the map hub) and the TR/EN toggle; on every other page also a way back to the map. On the home page,
 * while the visitor is on the map or in one of its stories, also the way out of the map: down to the sections under it.
 * Tightens on scroll and draws page progress on the home page.
 */
export default function Nav({ hasStory }: { hasStory: boolean }) {
  const { t, i18n } = useTranslation(["common", "areas"]);
  const current: Lang = i18n.language === "en" ? "en" : "tr";
  const path = usePath();
  const isHome = path === ROUTES.home;
  const isReduced = useReducedMotion();
  const [isScrolled, setIsScrolled] = useState(false);
  const { scrollY, scrollYProgress } = useScroll();
  const [isPastMap, setIsPastMap] = useState(false);
  const isExitLocked = useExitLocked();
  useMotionValueEvent(scrollY, "change", (y) => {
    setIsScrolled(y > SCROLLED_AFTER);
    /* Measured on the hub only: while a story is open the sections under the map are folded away. */
    const after = hasStory ? null : document.getElementById(AFTER_MAP_ID);
    if (after) setIsPastMap(after.getBoundingClientRect().top < window.innerHeight * PAST_MAP_AT);
  });
  const hasExit = isHome && (hasStory || !isPastMap);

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
      <div className={isScrolled ? "nav__bar is-scrolled" : "nav__bar"} data-exit={hasExit}>
        <Link to={ROUTES.home} className="nav__logo" aria-label={t("nav.home")} onClick={goTop}>
          <Logo size={LOGO_TEXT_SIZE} markSize={LOGO_MARK_SIZE} />
        </Link>
        {isHome ? null : (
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
          <div className="nav__lang" role="group" aria-label={t("nav.language")}>
            {LANGS.map((lang) => (
              <button key={lang} type="button" className="nav__langbtn" aria-pressed={lang === current} onClick={() => switchLang(lang)}>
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
