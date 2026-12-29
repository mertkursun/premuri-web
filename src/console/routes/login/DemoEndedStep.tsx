import { useTranslation } from "react-i18next";
import { StepHeader } from "../../components/auth/StepHeader";
import { usePageMeta } from "../../hooks/usePageMeta";
import { DEMO_ENTRY_PATH, enterpriseHref } from "../paths";
import { ConsoleLink } from "../Redirect";
import { siteHref } from "../host";

/**
 * Shown in place of the login form when a demo was open in this tab and its session is gone (DESIGN-DEMO-ENTRY §6): a
 * visitor has no account to sign in with, so the ways on are the demo again or the page for organisations.
 */
export function DemoEndedStep({ onSignIn }: { onSignIn: () => void }) {
  const { t, i18n } = useTranslation("console");
  const headingRef = usePageMeta(t("demoEntry.ended"));
  return (
    <div className="pc-step">
      <StepHeader title={t("demoEntry.ended")} lead={t("demoEntry.endedLead")} headingRef={headingRef} />
      <ConsoleLink className="pc-btn pc-btn--primary pc-btn--lg pc-btn--block" to={DEMO_ENTRY_PATH}>
        {t("demoEntry.reopen")}
      </ConsoleLink>
      <div className="pc-step__links">
        <a className="pc-link" href={siteHref(enterpriseHref(i18n.language))}>{t("demoEntry.back")}</a>
        <button type="button" className="pc-link" onClick={onSignIn}>{t("demoEntry.signIn")}</button>
      </div>
    </div>
  );
}
