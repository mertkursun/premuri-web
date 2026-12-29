import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { TextField } from "../../../console/components/ui/TextField";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Section } from "../../components/Facts";
import { SelectField } from "../../../console/components/ui/SelectField";
import { errorKey } from "../../errors";
import type { AdminCall } from "../../services/call";
import { useAdminAction } from "../../services/useAdmin";
import { LANGUAGES, type UserCard } from "./model";

type Kind = "profile" | "phone" | "device" | "invites" | "mfa" | "grant" | "revoke";

const ACTIONS: Record<Kind, string> = {
  profile: "users.update_profile",
  phone: "users.update_phone",
  device: "users.unlock_device",
  invites: "users.reset_invites",
  mfa: "users.reset_second_step",
  grant: "grants.give",
  revoke: "grants.revoke",
};

const EMPTY = { fullName: "", language: "", timezone: "", phone: "", entitlement: "pro", days: "30" };
type Form = typeof EMPTY;

const PHONE = /^\+[1-9]\d{7,14}$/;

const isComplete = (kind: Kind, form: Form) => {
  if (kind === "profile") return Boolean(form.fullName.trim() || form.language || form.timezone.trim());
  if (kind === "phone") return PHONE.test(form.phone.trim());
  if (kind === "grant") return /^\d{1,3}$/.test(form.days) && Number(form.days) >= 1 && Number(form.days) <= 366;
  return true;
};

const inputFor = (kind: Kind, form: Form, email: string) => {
  if (kind === "profile") return { fullName: form.fullName.trim(), language: form.language, timezone: form.timezone.trim() };
  if (kind === "phone") return { phone: form.phone.trim() };
  if (kind === "mfa") return { confirmEmail: email };
  if (kind === "grant") return { entitlement: form.entitlement, days: Number(form.days) };
  if (kind === "revoke") return { entitlement: form.entitlement };
  return {};
};

export function SupportActions({ call, card }: { call: AdminCall; card: UserCard }) {
  const { t } = useTranslation();
  const action = useAdminAction<{ synced?: boolean; notified?: boolean }>(call);
  const [kind, setKind] = useState<Kind | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const email = card.account?.email?.toLowerCase() ?? "";
  const isOwner = card.orgRoles.some((r) => r.role === "owner" && r.status === "active");
  const kinds: Kind[] = ["profile", "phone", "device", "invites", ...(isOwner ? (["mfa"] as const) : []), "grant", "revoke"];
  const change = (patch: Partial<Form>) => setForm((current) => ({ ...current, ...patch }));

  const open = (next: Kind) => {
    action.reset();
    setForm(EMPTY);
    setKind(next);
  };
  const confirm = (reason: string) => {
    if (!kind) return;
    const input = { userId: card.userId, ...inputFor(kind, form, email) };
    action.mutate({ action: ACTIONS[kind], input, reason }, { onSettled: () => setKind(null) });
  };

  const text = (name: keyof Form, label: string) => (
    <TextField id={`support-${name}`} label={label} value={form[name]} onChange={(event) => change({ [name]: event.target.value })} />
  );
  const entitlement = (
    <SelectField id="support-entitlement" label={t("support.grant.entitlement")} value={form.entitlement}
      onChange={(value) => change({ entitlement: value })}
      options={[{ value: "pro", label: "Pro" }, { value: "plus", label: "Plus" }]} />
  );

  return (
    <Section title={t("support.title")}>
      {action.isSuccess ? (
        <Notice tone="success">{t(action.data?.synced === false ? "support.syncLate" : "support.done")}</Notice>
      ) : null}
      {action.isSuccess && action.data?.notified === false ? <Notice tone="error">{t("support.notNotified")}</Notice> : null}
      {action.error ? <Notice tone="error">{t(errorKey(action.error))}</Notice> : null}
      <div className="pc-actions">
        {kinds.map((name) => (
          <Button key={name} variant="outline" size="sm" onClick={() => open(name)}>{t(`support.${name}.button`)}</Button>
        ))}
      </div>
      {kind ? (
        <ConfirmDialog title={t(`support.${kind}.title`)} description={t(`support.${kind}.body`)}
          confirmLabel={t(`support.${kind}.button`)} phrase={kind === "mfa" ? email : undefined}
          isValid={isComplete(kind, form)} isBusy={action.isPending} onConfirm={confirm} onClose={() => setKind(null)}>
          {kind === "profile" ? (
            <>
              {text("fullName", t("support.profile.fullName"))}
              <SelectField id="support-language" label={t("support.profile.language")} value={form.language}
                onChange={(language) => change({ language })}
                options={[{ value: "", label: t("support.profile.keep") }, ...LANGUAGES.map((l) => ({ value: l, label: l }))]} />
              {text("timezone", t("support.profile.timezone"))}
            </>
          ) : null}
          {kind === "phone" ? text("phone", t("support.phone.field")) : null}
          {kind === "grant" || kind === "revoke" ? entitlement : null}
          {kind === "grant" ? text("days", t("support.grant.days")) : null}
        </ConfirmDialog>
      ) : null}
    </Section>
  );
}
