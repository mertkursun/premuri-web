import { useTranslation } from "react-i18next";
import { splitCode } from "../../../lib/patientForm";
import { FACILITY_PATHS } from "../../../routes/facilityPaths";
import { PATHS } from "../../../routes/paths";
import { ConsoleLink } from "../../../routes/Redirect";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/Notice";
import { OrgErrorNotice } from "../../ui/states";
import type { AdmitOutcome } from "./useAdmitFlow";

/**
 * After the admission: what was written, and what was not. With a written statement the resident is admitted; with
 * consent in the app the family code is shown once and the resident waits as "consent awaited".
 */
export function AdmitDone({ outcome, facilityId, onAgain }: { outcome: AdmitOutcome; facilityId: string; onAgain: () => void }) {
  const { t } = useTranslation("console");
  const consentHref = `${PATHS.patients}/${outcome.admitted.groupId}`;
  return (
    <section className="pc-card pc-form pc-admit" aria-labelledby="pc-admit-done">
      <h2 id="pc-admit-done" className="pc-title" tabIndex={-1}>{t("facility.admit.done.title", { name: outcome.name })}</h2>
      <Notice tone="success">{t(outcome.isAttested ? "facility.admit.done.attested" : "facility.admit.done.pending")}</Notice>
      {outcome.code ? (
        <div className="pc-invite">
          <p className="pc-field__label">{t("facility.admit.done.codeTitle")}</p>
          <p className="pc-code pc-num">{splitCode(outcome.code)}</p>
          <p className="pc-caption">{t("facility.admit.done.codeBody")}</p>
        </div>
      ) : null}
      {outcome.contactError ? (
        <>
          <p className="pc-cell-warning">{t("facility.admit.done.contactFailed")}</p>
          <OrgErrorNotice error={outcome.contactError} />
        </>
      ) : null}
      {outcome.consentError ? (
        <>
          <p className="pc-cell-warning">{t("facility.admit.done.consentFailed")}</p>
          <OrgErrorNotice error={outcome.consentError} action={<ConsoleLink className="pc-btn pc-btn--outline pc-btn--sm" to={consentHref}>{t("facility.residents.toConsent")}</ConsoleLink>} />
        </>
      ) : null}
      <div className="pc-form__actions">
        <Button variant="ghost" onClick={onAgain}>{t("facility.admit.done.again")}</Button>
        <ConsoleLink className="pc-btn pc-btn--primary" to={`${FACILITY_PATHS.residents}?facility=${facilityId}`}>{t("facility.admit.done.toResidents")}</ConsoleLink>
      </div>
    </section>
  );
}
