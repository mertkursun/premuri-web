import { useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { keys } from "../../hooks/queryKeys";
import { useWorkPhones } from "../../hooks/useContacts";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { toE164 } from "../../lib/phone";
import { setWorkPhone } from "../../services/workPhones";
import type { StaffMember } from "../../types/org";
import { Button } from "../ui/Button";
import { LoadError, LoadingState, OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";

/**
 * Work phone of an active staff member. Owner and manager only: for anybody else nothing is drawn and nothing is
 * asked of the server (the number has no client grant; `20270120000006`).
 */
export function WorkPhoneCard({ member, name }: { member: StaffMember; name: string }) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const isAllowed = (role === "owner" || role === "manager") && member.status === "active";
  const phones = useWorkPhones(orgId, isAllowed);
  if (!isAllowed) return null;
  return (
    <section className="pc-card pc-block pc-col-4" aria-labelledby="work-phone-title">
      <h2 className="pc-subtitle" id="work-phone-title">{t("workPhone.title")}</h2>
      {phones.data ? (
        <WorkPhoneForm key={phones.dataUpdatedAt} memberId={member.memberId} name={name} stored={phones.data.find((row) => row.memberId === member.memberId)?.workPhone ?? ""} />
      ) : phones.error ? (
        <LoadError error={phones.error} onRetry={() => void phones.refetch()} />
      ) : (
        <LoadingState />
      )}
    </section>
  );
}

function WorkPhoneForm({ memberId, name, stored }: { memberId: string; name: string; stored: string }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const [value, setValue] = useState(stored);
  const [isInvalid, setIsInvalid] = useState(false);
  const { run, isPending, error, reset } = useOrgAction();
  const hasServerPhoneError = error?.code === "INVALID_PHONE";
  const submit = async () => {
    if (isPending || value.trim() === stored) return;
    const isEmpty = value.trim() === "";
    const phone = isEmpty ? null : toE164(value);
    setIsInvalid(!isEmpty && phone === null);
    if (!isEmpty && phone === null) return document.getElementById("work-phone")?.focus();
    const result = await run(() => setWorkPhone(memberId, phone), [keys.workPhones(orgId)]);
    if (result.ok) showFlash(t(`workPhone.done.${result.data.status}`, { name }));
  };
  return (
    <form
      className="pc-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <TextField
        id="work-phone"
        className="pc-num"
        label={t("workPhone.label")}
        type="tel"
        inputMode="tel"
        autoComplete="off"
        value={value}
        placeholder={t("workPhone.example")}
        hint={t("workPhone.hint")}
        error={isInvalid || hasServerPhoneError ? t("errors.org.INVALID_PHONE") : null}
        onChange={(event) => {
          setValue(event.target.value);
          setIsInvalid(false);
          reset();
        }}
      />
      {error && !hasServerPhoneError ? <OrgErrorNotice error={error} /> : null}
      <div className="pc-actions">
        <Button type="submit" variant="soft" isLoading={isPending}>{t("workPhone.save")}</Button>
      </div>
    </form>
  );
}
