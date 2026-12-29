import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Facts, Section } from "../../components/Facts";
import { QueryBody } from "../../components/QueryBody";
import { errorKey } from "../../errors";
import { dateTime } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminAction, useAdminQuery } from "../../services/useAdmin";
import type { Campaign, CampaignList, Preview, TestResult } from "./model";

interface SendSectionProps {
  call: AdminCall;
  campaign: Campaign;
  sending: CampaignList["sending"];
  /** Unsaved changes: a test or an approval would be about the saved text. */
  isDirty: boolean;
}

export function AudienceFacts({ preview }: { preview: Preview }) {
  const { t } = useTranslation();
  const languages = Object.entries(preview.byLanguage)
    .map(([language, count]) => `${t(`campaigns.languages.${language}`)}: ${count}`)
    .join(", ");
  return (
    <>
      <Facts items={[
        [t("campaigns.audience.eligible"), preview.eligible],
        [t("campaigns.audience.byLanguage"), languages || "0"],
        [t("campaigns.audience.accounts"), preview.accounts],
        [t("campaigns.audience.noConsent"), preview.noConsent],
      ]} />
      {Object.keys(preview.excluded).length === 0 ? null : (
        <>
          <h3 className="pc-field__label">{t("campaigns.audience.excluded")}</h3>
          <Facts items={Object.entries(preview.excluded).map(([reason, count]) => [t(`campaigns.reason.${reason}`), count])} />
        </>
      )}
    </>
  );
}

/** Audience, test send and approval of a saved draft. */
export function SendSection({ call, campaign, sending, isDirty }: SendSectionProps) {
  const { t } = useTranslation();
  const preview = useAdminQuery<Preview>(call, "campaigns.preview", { id: campaign.id });
  const test = useAdminAction<TestResult>(call);
  const approve = useAdminAction(call);
  const [isApproving, setApproving] = useState(false);
  const eligible = preview.data?.eligible ?? 0;
  const canApprove = sending.isEnabled && !isDirty && campaign.testedAt !== null && eligible > 0;
  const error = test.error ?? approve.error;

  return (
    <>
      <Section title={t("campaigns.audience.title")}>
        <QueryBody query={preview}>{(data) => <AudienceFacts preview={data} />}</QueryBody>
      </Section>
      <Section title={t("campaigns.send.title")}>
        <p>{t("campaigns.send.testLead")}</p>
        <p>{campaign.testedAt ? t("campaigns.send.tested", { at: dateTime(campaign.testedAt) }) : t("campaigns.send.notTested")}</p>
        {isDirty ? <Notice tone="info">{t("campaigns.send.saveFirst")}</Notice> : null}
        {test.data ? (
          <Notice tone={test.data.sent > 0 ? "success" : "error"}>
            {t("campaigns.send.testResult", { count: test.data.sent })}
            {test.data.skipped.map((row) => (
              <span className="pc-cell-sub" key={row.userId}>{`${row.userId.slice(0, 8)}: ${t(`campaigns.reason.${row.reason}`)}`}</span>
            ))}
          </Notice>
        ) : null}
        {error ? <Notice tone="error">{t(errorKey(error))}</Notice> : null}
        <div className="pc-dialog__actions">
          <Button variant="outline" disabled={!sending.isEnabled || isDirty} isLoading={test.isPending}
            onClick={() => test.mutate({ action: "campaigns.test", input: { id: campaign.id } })}>
            {t("campaigns.send.test")}
          </Button>
          <Button disabled={!canApprove} onClick={() => setApproving(true)}>{t("campaigns.send.approve")}</Button>
        </div>
      </Section>
      {isApproving ? (
        <ConfirmDialog title={t("campaigns.approve.title")} description={t("campaigns.approve.body", { count: eligible, hours: campaign.windowHours })}
          phrase={String(eligible)} confirmLabel={t("campaigns.send.approve")} isBusy={approve.isPending}
          onClose={() => setApproving(false)}
          onConfirm={(reason) =>
            approve.mutate(
              { action: "campaigns.approve", input: { id: campaign.id, revision: campaign.revision, expectedAudience: eligible }, reason },
              { onSettled: () => setApproving(false) },
            )} />
      ) : null}
    </>
  );
}
