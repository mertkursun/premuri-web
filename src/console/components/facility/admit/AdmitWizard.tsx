import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useNow } from "../../../hooks/useNow";
import { facilityCodeOf } from "../../../services/facility/call";
import { Button } from "../../ui/Button";
import { OrgErrorNotice } from "../../ui/states";
import { Stepper } from "../../ui/Stepper";
import { ContactForm } from "../ContactForm";
import { BedStep } from "./BedStep";
import { ConsentStep } from "./ConsentStep";
import { IdentityStep } from "./IdentityStep";
import { ADMIT_STEPS, type AdmitFlow } from "./useAdmitFlow";

/** The four steps of an admission behind one form; the step's heading takes the focus when the step opens. */
export function AdmitWizard({ facilityId, flow }: { facilityId: string; flow: AdmitFlow }) {
  const { t } = useTranslation("console");
  const thisYear = useNow().getFullYear();
  const heading = useRef<HTMLHeadingElement>(null);
  const isFirst = useRef(true);
  const { step, draft, errors, error } = flow;
  useEffect(() => {
    /* Not on arrival: the page title has just been announced. */
    if (isFirst.current) isFirst.current = false;
    else heading.current?.focus();
  }, [step]);
  const isBedTaken = facilityCodeOf(error) === "FACILITY_BED_OCCUPIED";
  return (
    <form
      className="pc-card pc-form pc-admit"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (flow.isLast) void flow.submit();
        else flow.forward();
      }}
    >
      <Stepper label={t("facility.admit.steps.label")} steps={ADMIT_STEPS.map((id) => ({ id, label: t(`facility.admit.steps.${id}`) }))} current={step} doneLabel={t("facility.admit.steps.done")} />
      <h2 ref={heading} tabIndex={-1} className="pc-subtitle">{t("facility.admit.stepOf", { step: flow.index + 1, total: ADMIT_STEPS.length, title: t(`facility.admit.steps.${step}`) })}</h2>
      {step === "identity" ? <IdentityStep draft={draft.identity} errors={errors.identity} thisYear={thisYear} onChange={(patch) => flow.change({ identity: { ...draft.identity, ...patch } })} /> : null}
      {step === "contact" ? (
        <>
          <p className="pc-caption">{t("facility.admit.contactNote")}</p>
          <ContactForm idPrefix="admit-contact" draft={draft.contact} errors={errors.contact} onChange={(patch) => flow.change({ contact: { ...draft.contact, ...patch } })} />
        </>
      ) : null}
      {step === "consent" ? <ConsentStep draft={draft.consent} errors={errors.consent} onChange={(patch) => flow.change({ consent: { ...draft.consent, ...patch } })} /> : null}
      {step === "bed" ? <BedStep facilityId={facilityId} bedId={draft.bedId} error={isBedTaken ? t("facility.errors.FACILITY_BED_OCCUPIED") : null} onChange={(bedId) => flow.change({ bedId })} /> : null}
      {error && !isBedTaken ? <OrgErrorNotice error={error} /> : null}
      <div className="pc-form__actions">
        {flow.index > 0 ? <Button variant="ghost" disabled={flow.isPending} onClick={flow.back}>{t("facility.common.back")}</Button> : <span />}
        <Button type="submit" isLoading={flow.isPending}>{t(flow.isLast ? "facility.admit.submit" : "common.continue")}</Button>
      </div>
    </form>
  );
}
