import { useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useStaffNames } from "../../hooks/useStaffNames";
import { consentLabel, type ConsentLabel } from "../../lib/manageModel";
import { canManageStaff } from "../../lib/staffModel";
import { requestConsent } from "../../services/patients";
import type { GroupConsent, OrgPatient } from "../../types/org";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";
import { Tag, type TagTone } from "../ui/Tag";
import { AttestDialog } from "./AttestDialog";
import { ConsentRequest } from "./ConsentRequest";
import { RevokeDialog } from "./RevokeDialog";

const TONE: Record<ConsentLabel, TagTone> = { granted: "success", attested: "success", pending: "primary", none: "primary", declined: "warning", revoked: "neutral" };

interface ConsentPanelProps { patient: OrgPatient; groupId: string; consent: GroupConsent | null }

/** Status, how it was given, and what can be done next. */
export function ConsentPanel({ patient, groupId, consent }: ConsentPanelProps) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const [dialog, setDialog] = useState<"attest" | "revoke" | "request" | null>(null);
  const { run, isPending, error } = useOrgAction();
  const label = consentLabel(consent);
  const isGranted = consent?.status === "granted";
  const askAgain = consent && (consent.status === "declined" || consent.status === "revoked") ? consent.subjectUserId : null;
  const canRequest = !isGranted && consent?.status !== "pending";
  const request = async (subjectUserId: string) => {
    const result = await run(() => requestConsent(groupId, subjectUserId), [keys.consents(orgId), keys.overview(orgId)]);
    if (result.ok) showFlash(t("consent.requested"));
  };
  return (
    <section className="pc-card pc-block pc-col-5" aria-labelledby="consent-title">
      <div className="pc-block__head">
        <h2 className="pc-subtitle" id="consent-title">{t("consent.title")}</h2>
        <Tag tone={TONE[label]}>{t(`consent.label.${label}`)}</Tag>
      </div>
      <p>{t(`consent.explain.${label}`)}</p>
      {consent ? <ConsentFacts consent={consent} /> : null}
      {error ? <OrgErrorNotice error={error} /> : null}
      <div className="pc-actions">
        {askAgain ? <Button isLoading={isPending} onClick={() => void request(askAgain)}>{t("consent.askAgain")}</Button> : null}
        {canRequest ? <Button variant={askAgain ? "outline" : "primary"} onClick={() => setDialog("request")}>{t(askAgain ? "consent.askOther" : "consent.ask")}</Button> : null}
        {!isGranted ? <Button variant="outline" onClick={() => setDialog("attest")}>{t("consent.attest")}</Button> : null}
        {isGranted && canManageStaff(role) ? <Button variant="danger-outline" onClick={() => setDialog("revoke")}>{t("consent.revoke")}</Button> : null}
      </div>
      {isGranted && !canManageStaff(role) ? <p className="pc-caption">{t("consent.revokeWho")}</p> : null}
      {dialog === "request" ? (
        <Dialog title={t("consentRequest.title")} onClose={() => setDialog(null)}>
          <ConsentRequest
            groupId={groupId}
            onSent={() => {
              setDialog(null);
              showFlash(t("consent.requested"));
            }}
            renderSkip={() => <Button variant="ghost" onClick={() => setDialog(null)}>{t("common.close")}</Button>}
          />
        </Dialog>
      ) : null}
      {dialog === "attest" ? (
        <AttestDialog
          groupId={groupId}
          onClose={() => setDialog(null)}
          onDone={() => {
            setDialog(null);
            showFlash(t("attest.done"));
          }}
        />
      ) : null}
      {dialog === "revoke" ? <RevokeDialog patient={patient} groupId={groupId} onClose={() => setDialog(null)} /> : null}
    </section>
  );
}

function ConsentFacts({ consent }: { consent: GroupConsent }) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const names = useStaffNames();
  const facts: [string, string | null][] = [
    ["method", t(`consent.method.${consent.method}`)],
    ["subject", [consent.subjectName, t(`consent.subject.${consent.subject}`)].filter(Boolean).join(" · ")],
    ["document", consent.documentRef],
    ["signedOn", consent.signedOn ? format.day(consent.signedOn) : null],
    ["attestedBy", consent.attestedBy ? names.byUser(consent.attestedBy) : null],
    ["requestedAt", consent.method === "in_app" ? format.dateTime(consent.requestedAt) : null],
    ["grantedAt", consent.grantedAt ? format.dateTime(consent.grantedAt) : null],
    ["revokedAt", consent.revokedAt ? format.dateTime(consent.revokedAt) : null],
  ];
  return (
    <dl className="pc-facts pc-num">
      {facts.map(([key, value]) => (value ? <div key={key}><dt>{t(`consent.fact.${key}`)}</dt><dd>{value}</dd></div> : null))}
    </dl>
  );
}
