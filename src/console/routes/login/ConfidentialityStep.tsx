import { CircleAlert } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/authContext";
import { membershipsKey, useOrg } from "../../auth/orgContext";
import { useLoginSteps } from "../../auth/useLoginSteps";
import { StepHeader } from "../../components/auth/StepHeader";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";
import { usePageMeta } from "../../hooks/usePageMeta";
import { acknowledgeConfidentiality } from "../../services/orgSession";
import type { OrgMembership } from "../../types/org";
import { goTo } from "../location";
import { PATHS, withQuery } from "../paths";
import { Redirect } from "../Redirect";

/** K3 · confidentiality pledge on the first console entry into an organization (DESIGN-CONSOLE §8.2, PRD §6.2). */
export function ConfidentialityStep() {
  const { t } = useTranslation("console");
  const { userId } = useAuth();
  const org = useOrg();
  const steps = useLoginSteps();
  const queryClient = useQueryClient();
  const headingRef = usePageMeta(t("meta.confidentiality"));
  const [isAccepted, setIsAccepted] = useState(false);
  const [hasConfirmError, setHasConfirmError] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const checkboxRef = useRef<HTMLInputElement>(null);
  const membership = org.selected;

  if (org.status === "ready" && !membership) return <Redirect to={withQuery(PATHS.org, { next: steps.next })} />;
  if (!membership) return <p className="pc-caption" role="status">{t("common.loading")}</p>;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isAccepted) {
      setHasConfirmError(true);
      return checkboxRef.current?.focus();
    }
    setIsBusy(true);
    setHasFailed(false);
    const result = await acknowledgeConfidentiality(membership.orgId);
    setIsBusy(false);
    if (!result.ok) return setHasFailed(true);
    const ackAt = new Date().toISOString();
    queryClient.setQueryData<OrgMembership[]>(membershipsKey(userId, "aal2"), (rows) =>
      rows?.map((row) => (row.memberId === membership.memberId ? { ...row, confidentialityAckAt: ackAt } : row)),
    );
    goTo(steps.next);
  };

  return (
    <div className="pc-step">
      <StepHeader title={t("ack.title")} lead={t("ack.lead", { org: membership.orgName })} headingRef={headingRef} />
      {hasFailed ? <Notice tone="error">{t("ack.failed")}</Notice> : null}
      <ul className="pc-pledge">
        <li>{t("ack.item1")}</li>
        <li>{t("ack.item2")}</li>
        <li>{t("ack.item3")}</li>
      </ul>
      <form className="pc-form" noValidate onSubmit={(event) => void submit(event)}>
        <div className={`pc-check${hasConfirmError ? " pc-check--error" : ""}`}>
          <input
            ref={checkboxRef}
            id="pledge"
            type="checkbox"
            checked={isAccepted}
            onChange={(event) => {
              setIsAccepted(event.target.checked);
              setHasConfirmError(false);
            }}
            aria-invalid={hasConfirmError || undefined}
            aria-describedby={hasConfirmError ? "pledge-error" : undefined}
          />
          <label htmlFor="pledge">{t("ack.confirm")}</label>
          {hasConfirmError ? (
            <p className="pc-field__error" id="pledge-error">
              <CircleAlert size={16} aria-hidden="true" />
              <span>{t("ack.confirmError")}</span>
            </p>
          ) : null}
        </div>
        <Button type="submit" size="lg" isBlock isLoading={isBusy} loadingLabel={t("common.loading")}>
          {t("common.continue")}
        </Button>
      </form>
    </div>
  );
}
