import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAttestation } from "../../hooks/useAttestation";
import { CONSENT_METHODS, type ConsentMethod } from "../../types/org";
import { Button } from "../ui/Button";
import { OrgErrorNotice } from "../ui/states";
import { AttestFields } from "./AttestFields";
import { ConsentRequest } from "./ConsentRequest";

/** What really happened in step 2: `waiting` means that no request went out yet. */
export type ConsentOutcome = "requested" | "waiting" | "attested";
interface StepProps { groupId: string; onDone: (outcome: ConsentOutcome) => void }

/** Step 2: how the consent will be given. A request can go only to someone who joined; a written statement is saved here. */
export function ConsentStep({ groupId, onDone }: StepProps) {
  const { t } = useTranslation("console");
  const [method, setMethod] = useState<ConsentMethod>("in_app");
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
        <ConsentRequest
          groupId={groupId}
          onSent={() => onDone("requested")}
          renderSkip={(hasPeople) => <Button variant={hasPeople ? "ghost" : "primary"} onClick={() => onDone("waiting")}>{t(hasPeople ? "wizard.skipRequest" : "common.continue")}</Button>}
        />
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
