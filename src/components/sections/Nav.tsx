import { motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { ROUTES } from "../../config/site";
import { LANGS, type Lang } from "../../i18n";
import { Link } from "../../router/Link";
import { usePath } from "../../router/history";
import Logo from "../ui/Logo";
import StoreBadge from "../ui/StoreBadge";
import "./Nav.css";

const SCROLLED_AFTER = 24;

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => unknown };

/** Floating glass nav: logo, TR/EN toggle, store badge. Tightens on scroll and draws page progress on the home page. */
export default function Nav() {
  const { t, i18n } = useTranslation();
  const current: Lang = i18n.language === "en" ? "en" : "tr";
  const isHome = usePath() === ROUTES.home;
  const isReduced = useReducedMotion();
  const [isScrolled, setIsScrolled] = useState(false);
  const { scrollY, scrollYProgress } = useScroll();
  useMotionValueEvent(scrollY, "change", (y) => setIsScrolled(y > SCROLLED_AFTER));

  /** Cross-fades the whole page when the language flips (View Transitions); plain swap elsewhere. */
  const switchLang = (lang: Lang) => {
    const doc = document as ViewTransitionDocument;
    const swap = () => flushSync(() => void i18n.changeLanguage(lang));
    if (isReduced || !doc.startViewTransition || lang === current) void i18n.changeLanguage(lang);
    else doc.startViewTransition(swap);
  };
  return (
    <header className="nav">
      <div className={isScrolled ? "nav__bar is-scrolled" : "nav__bar"}>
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
                onClick={() => switchLang(lang)}
              >
                {lang.toUpperCase()}
              </button>
            ))}
          </div>
          <span className="nav__store nav__store--full"><StoreBadge tone="light" /></span>
          <span className="nav__store nav__store--icon"><StoreBadge tone="light" isCompact /></span>
        </div>
        {isHome && !isReduced ? <motion.span className="nav__progress" style={{ scaleX: scrollYProgress }} aria-hidden="true" /> : null}
      </div>
    </header>
  );
}
