import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAttestation } from "../../hooks/useAttestation";
import type { FamilyCode } from "./FamilyInvitePanel";
import { FamilyInvitePanel } from "./FamilyInvitePanel";
import { CONSENT_METHODS, type ConsentMethod } from "../../types/org";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { OrgErrorNotice } from "../ui/states";
import { AttestFields } from "./AttestFields";

/** What really happened in step 2: `waiting` means that no request went out yet. */
export type ConsentOutcome = "requested" | "waiting" | "attested";
interface StepProps { groupId: string; onDone: (outcome: ConsentOutcome, familyCode?: FamilyCode | null) => void }

/**
 * Step 2: how the consent will be given. A request can go only to someone who joined, and nobody has yet: the in-app
 * way hands out the family code here and leaves the request for later. A written statement is saved here.
 */
export function ConsentStep({ groupId, onDone }: StepProps) {
  const { t } = useTranslation("console");
  const [method, setMethod] = useState<ConsentMethod>("in_app");
  const [familyCode, setFamilyCode] = useState<FamilyCode | null>(null);
  return (
    <div className="pc-form">
      <fieldset className="pc-fieldset">
        <legend>{t("wizard.methodLegend")}</legend>
        {CONSENT_METHODS.map((value) => (
          <label key={value} className="pc-option">
            <input type="radio" name="consent-method" value={value} checked={method === value} onChange={() => setMethod(value)} />
            <span>
              <strong>{t(`consent.method.${value}`)}</strong>
              <span className="pc-cell-sub">{t(`wizard.methodHint.${value}`)}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {method === "in_app" ? (
        <>
          <Notice tone="info">{t("wizard.inAppOrder")}</Notice>
          <FamilyInvitePanel groupId={groupId} initialRole="patient" onCode={setFamilyCode} />
          <div className="pc-form__actions">
            <Button variant={familyCode ? "primary" : "ghost"} onClick={() => onDone("waiting", familyCode)}>{t(familyCode ? "common.continue" : "wizard.skipCode")}</Button>
          </div>
        </>
      ) : (
        <WrittenStatement groupId={groupId} onDone={onDone} />
      )}
    </div>
  );
}

function WrittenStatement({ groupId, onDone }: StepProps) {
  const { t } = useTranslation("console");
  const form = useAttestation(groupId, () => onDone("attested"));
  return (
    <form
      className="pc-form"
      noValidate
      ref={form.formRef}
      onSubmit={(event) => {
        event.preventDefault();
        void form.submit();
      }}
    >
      <AttestFields value={form.value} errors={form.errors} today={form.today} onChange={form.setValue} />
      {form.error ? <OrgErrorNotice error={form.error} /> : null}
      <div className="pc-form__actions">
        <Button type="submit" isLoading={form.isPending}>{t("attest.submit")}</Button>
      </div>
    </form>
  );
}
