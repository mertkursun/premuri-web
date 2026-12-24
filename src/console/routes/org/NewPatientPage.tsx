import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ConsentStep, type ConsentOutcome } from "../../components/patient/ConsentStep";
import { FamilyInviteStep } from "../../components/patient/FamilyInviteStep";
import { PatientForm, type CreatedPatient } from "../../components/patient/PatientForm";

const STEPS = ["record", "consent", "invite"] as const;

/** `/console/patients/new` (E34): register entry → consent → family code. The group exists from step 2 on, so there is no way back. */
export function NewPatientPage() {
  const { t } = useTranslation("console");
  const [patient, setPatient] = useState<CreatedPatient | null>(null);
  const [outcome, setOutcome] = useState<ConsentOutcome | null>(null);
  const current = outcome ? 2 : patient ? 1 : 0;
  const step = STEPS[current] ?? "record";
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (current > 0) heading.current?.focus();
  }, [current]);
  return (
    <div className="pc-stack">
      <ol className="pc-progress" aria-label={t("wizard.progress")}>
        {STEPS.map((id, index) => (
          <li key={id} aria-current={index === current ? "step" : undefined} data-done={index < current || undefined}>
            <span className="pc-progress__dot pc-num" aria-hidden="true">{index + 1}</span>
            {t(`wizard.step.${id}`)}
            {index < current ? <span className="pc-sr">{t("wizard.stepDone")}</span> : null}
          </li>
        ))}
      </ol>
      <div className="pc-grid">
        <section className="pc-card pc-block pc-col-8" aria-labelledby="wizard-title">
          <h2 className="pc-title" id="wizard-title" ref={heading} tabIndex={-1}>{t(`wizard.title.${step}`)}</h2>
          {!patient ? <PatientForm onCreated={setPatient} /> : !outcome ? <ConsentStep groupId={patient.groupId} onDone={setOutcome} /> : <FamilyInviteStep patient={patient} outcome={outcome} />}
        </section>
        <aside className="pc-card pc-block pc-col-4 pc-aside" aria-labelledby="wizard-why">
          <h2 className="pc-subtitle" id="wizard-why">{t("wizard.why")}</h2>
          <p>{t(`wizard.whyBody.${step}`)}</p>
        </aside>
      </div>
    </div>
  );
}
