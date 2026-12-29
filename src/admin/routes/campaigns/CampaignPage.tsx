import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Facts, Section } from "../../components/Facts";
import { Link } from "../../components/Link";
import { QueryBody } from "../../components/QueryBody";
import { Empty } from "../../components/states";
import { errorKey } from "../../errors";
import { dateTime } from "../../format";
import { navigate } from "../../router";
import type { AdminCall } from "../../services/call";
import { useAdminAction, useAdminQuery } from "../../services/useAdmin";
import { CampaignForm } from "./CampaignForm";
import { type Campaign, type CampaignList, type Draft, draftOf, EMPTY_DRAFT, inputOf, isSavable } from "./model";
import { PhonePreview } from "./PhonePreview";
import { AudienceFacts, SendSection } from "./SendSection";
import { ServerState } from "./ServerState";

const OPEN = new Set(["draft", "approved", "sending"]);

function StopButton({ call, campaign }: { call: AdminCall; campaign: Campaign }) {
  const { t } = useTranslation();
  const stop = useAdminAction(call);
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      {stop.error ? <Notice tone="error">{t(errorKey(stop.error))}</Notice> : null}
      <div className="pc-dialog__actions">
        <Button variant="danger-outline" onClick={() => setOpen(true)}>{t("campaigns.stop.button")}</Button>
      </div>
      {isOpen ? (
        <ConfirmDialog title={t("campaigns.stop.title")} description={t("campaigns.stop.body")} confirmLabel={t("campaigns.stop.button")}
          isBusy={stop.isPending} onClose={() => setOpen(false)}
          onConfirm={(reason) =>
            stop.mutate({ action: "campaigns.stop", input: { id: campaign.id }, reason }, { onSettled: () => setOpen(false) })} />
      ) : null}
    </>
  );
}

function Editor({ call, campaign, sending }: { call: AdminCall; campaign: Campaign | null; sending: CampaignList["sending"] }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<Draft>(campaign ? draftOf(campaign) : EMPTY_DRAFT);
  const save = useAdminAction<Campaign>(call);
  const id = campaign?.id ?? null;
  const isDirty = !campaign || JSON.stringify(inputOf(draft, id)) !== JSON.stringify(inputOf(draftOf(campaign), id));
  const submit = () =>
    save.mutate(
      { action: "campaigns.save", input: inputOf(draft, id) },
      { onSuccess: (saved) => (id ? undefined : navigate(`/kampanyalar/${saved.id}`)) },
    );

  return (
    <>
      <Section title={t(campaign ? "campaigns.draftTitle" : "campaigns.newTitle")}>
        <CampaignForm draft={draft} onChange={setDraft} />
        <PhonePreview texts={draft.texts} />
        {save.error ? <Notice tone="error">{t(errorKey(save.error))}</Notice> : null}
        {save.isSuccess && !isDirty ? <Notice tone="success">{t("campaigns.saved")}</Notice> : null}
        <div className="pc-dialog__actions">
          <Button disabled={!isDirty || !isSavable(draft)} isLoading={save.isPending} onClick={submit}>{t("campaigns.save")}</Button>
        </div>
      </Section>
      {campaign ? (
        <>
          <SendSection call={call} campaign={campaign} sending={sending} isDirty={isDirty} />
          <StopButton call={call} campaign={campaign} />
        </>
      ) : null}
    </>
  );
}

/** A campaign that left the draft state: what goes out, how far it got, and "stop". */
function Summary({ call, campaign }: { call: AdminCall; campaign: Campaign }) {
  const { t } = useTranslation();
  return (
    <>
      <Section title={campaign.name}>
        <p><span className="pc-tag">{t(`campaigns.status.${campaign.status}`)}</span></p>
        <Facts items={[
          [t("campaigns.counts.sent"), campaign.counts.sent],
          [t("campaigns.counts.failed"), campaign.counts.failed],
          [t("campaigns.counts.noToken"), campaign.counts.noToken],
          [t("campaigns.counts.unknown"), campaign.counts.unknown],
          [t("campaigns.approvedAt"), dateTime(campaign.approvedAt)],
          [t("campaigns.expiresAt"), dateTime(campaign.expiresAt)],
          [t("campaigns.finishedAt"), dateTime(campaign.finishedAt)],
          [t("campaigns.form.slot"), t(`campaigns.slot.${campaign.slot}`)],
        ]} />
        <PhonePreview texts={campaign.texts} />
        {OPEN.has(campaign.status) ? <StopButton call={call} campaign={campaign} /> : null}
      </Section>
      {campaign.audience ? (
        <Section title={t("campaigns.audience.atApproval")}><AudienceFacts preview={campaign.audience} /></Section>
      ) : null}
    </>
  );
}

/** `id` null is a new campaign. */
export function CampaignPage({ call, id }: { call: AdminCall; id: string | null }) {
  const { t } = useTranslation();
  const query = useAdminQuery<CampaignList>(call, "campaigns.list");
  return (
    <div className="pc-stack">
      <div className="pc-pagebar"><Link className="pc-btn pc-btn--ghost pc-btn--md" href="/kampanyalar">{t("campaigns.back")}</Link></div>
      <QueryBody query={query}>
        {({ rows, sending }) => {
          const campaign = id ? rows.find((row) => row.id === id) : null;
          if (campaign === undefined) return <Empty title={t("campaigns.notFound")} />;
          return (
            <>
              <ServerState sending={sending} />
              {campaign && campaign.status !== "draft"
                ? <Summary call={call} campaign={campaign} />
                : <Editor key={campaign?.revision ?? 0} call={call} campaign={campaign} sending={sending} />}
            </>
          );
        }}
      </QueryBody>
    </div>
  );
}
