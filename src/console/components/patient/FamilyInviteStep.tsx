import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import { Notice } from "../ui/Notice";
import { ConsentRequest } from "./ConsentRequest";
import type { ConsentOutcome } from "./ConsentStep";
import { FamilyInvitePanel, type FamilyCode } from "./FamilyInvitePanel";
import type { CreatedPatient } from "./PatientForm";

/** Step 3: the group exists; a code brings the patient or the family in, and whoever joined can be asked for consent. */
export function FamilyInviteStep({ patient, outcome, familyCode = null }: { patient: CreatedPatient; outcome: ConsentOutcome; familyCode?: FamilyCode | null }) {
  const { t } = useTranslation("console");
  const [isSent, setIsSent] = useState(false);
  const shown: ConsentOutcome = isSent ? "requested" : outcome;
  return (
    <div className="pc-form">
      <Notice tone={shown === "waiting" ? "info" : "success"}>{t(`wizard.created.${shown}`, { name: patient.name })}</Notice>
      <FamilyInvitePanel groupId={patient.groupId} initialRole={outcome === "attested" ? "viewer" : "patient"} initial={familyCode} />
      {shown === "waiting" ? (
        <section className="pc-form" aria-labelledby="wizard-request">
          <h3 className="pc-subtitle" id="wizard-request">{t("consentRequest.title")}</h3>
          <p className="pc-caption">{t("wizard.requestLater")}</p>
          <ConsentRequest groupId={patient.groupId} onSent={() => setIsSent(true)} />
        </section>
      ) : null}
      <div className="pc-form__actions">
        <ConsoleLink className="pc-btn pc-btn--primary" to={`${PATHS.patients}/${patient.groupId}`}>{t("wizard.toGroup")}</ConsoleLink>
      </div>
    </div>
  );
}
