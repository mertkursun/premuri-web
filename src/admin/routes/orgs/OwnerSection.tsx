import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { TextField } from "../../../console/components/ui/TextField";
import { Section } from "../../components/Facts";
import { day } from "../../format";
import type { OrgDetail, OwnerInvite } from "./model";

interface OwnerSectionProps {
  org: OrgDetail;
  isBusy: boolean;
  onInvite: (email: string) => void;
  onCancel: () => void;
}

const INVITE_TONE: Record<OwnerInvite["state"], string> = {
  pending: "pc-tag pc-tag--warning",
  accepted: "pc-tag pc-tag--success",
  expired: "pc-tag",
};

/** Who owns the organisation, or the invitation that brings the first owner. */
export function OwnerSection({ org, isBusy, onInvite, onCancel }: OwnerSectionProps) {
  const { t } = useTranslation();
  const invite = org.ownerInvite ?? null;
  const isPending = org.owners.length === 0 && invite?.state === "pending";
  return (
    <Section title={t("org.owner")}>
      {org.owners.length > 0 ? (
        <ul>{org.owners.map((owner) => <li key={owner.email}>{owner.name ? `${owner.name} · ` : ""}{owner.email}</li>)}</ul>
      ) : null}
      {invite && (org.owners.length === 0 || invite.state === "accepted") ? (
        <p>
          <span className={INVITE_TONE[invite.state]}>{t(`org.invite.state.${invite.state}`)}</span>{" "}
          {t("org.invite.sent", { email: invite.email, sent: day(invite.sentAt), expires: day(invite.expiresAt) })}
        </p>
      ) : null}
      {isPending && invite ? (
        <div className="pc-actions">
          <Button variant="outline" disabled={isBusy || org.isDemo} onClick={() => onInvite(invite.email)}>{t("org.invite.resend")}</Button>
          <Button variant="ghost" disabled={isBusy || org.isDemo} onClick={onCancel}>{t("org.invite.cancel")}</Button>
        </div>
      ) : null}
      {org.owners.length === 0 && !isPending ? <InviteForm key={invite?.email} email={invite?.email ?? ""} isDisabled={org.isDemo} onInvite={onInvite} /> : null}
    </Section>
  );
}

function InviteForm({ email: initial, isDisabled, onInvite }: { email: string; isDisabled: boolean; onInvite: (email: string) => void }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState(initial);
  const [hasError, setHasError] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    setHasError(!isValid);
    if (isValid) onInvite(email.trim());
  };
  return (
    <form className="pc-form" noValidate onSubmit={submit}>
      <p>{t("org.noOwner")}</p>
      <TextField id="owner-email" type="email" label={t("create.field.ownerEmail")} value={email} disabled={isDisabled}
        error={hasError ? t("org.invite.emailError") : undefined} onChange={(event) => setEmail(event.target.value)} />
      <div className="pc-actions"><Button type="submit" variant="outline" disabled={isDisabled}>{t("org.invite.send")}</Button></div>
    </form>
  );
}
