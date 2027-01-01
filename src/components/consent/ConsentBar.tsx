import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { saveChoice, useConsent } from "../../analytics/consent";
import { isAnalyticsAvailable } from "../../analytics/gtag";
import { ROUTES } from "../../config/site";
import { Link } from "../../router/Link";
import "./ConsentBar.css";

/** Where the privacy policy explains the analytics cookies. */
export const COOKIES_HREF = `${ROUTES.privacy}#site-analytics`;

/**
 * The analytics question: a compact bar at the foot of the window with two equal answers. Shown while there is no answer,
 * and again when the visitor asks for it from the footer. Not drawn at all where analytics is not configured.
 */
export default function ConsentBar() {
  const { t } = useTranslation();
  const { choice, isReopened } = useConsent();
  const bar = useRef<HTMLElement>(null);
  const isOpen = isAnalyticsAvailable() && (choice === null || isReopened);
  /* Asked for from the footer: the keyboard lands on the bar instead of staying on a link far below it. */
  useEffect(() => {
    if (isOpen && isReopened) bar.current?.focus();
  }, [isOpen, isReopened]);
  if (!isOpen) return null;
  return (
    <section className="consent" ref={bar} tabIndex={-1} aria-label={t("consent.label")}>
      <p className="consent__text">
        {t("consent.text")} <Link to={COOKIES_HREF}>{t("consent.more")}</Link>
      </p>
      <div className="consent__actions">
        <button type="button" className="consent__btn" onClick={() => saveChoice("denied")}>{t("consent.reject")}</button>
        <button type="button" className="consent__btn" onClick={() => saveChoice("granted")}>{t("consent.accept")}</button>
      </div>
    </section>
  );
}
