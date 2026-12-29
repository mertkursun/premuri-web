import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Dialog } from "../../../console/components/ui/Dialog";
import { Notice } from "../../../console/components/ui/Notice";
import { TextField } from "../../../console/components/ui/TextField";
import { SelectField } from "../../../console/components/ui/SelectField";
import { errorKey } from "../../errors";
import { today } from "../../format";
import type { AdminCall, AdminRequest } from "../../services/call";
import { useAdminAction } from "../../services/useAdmin";
import { CHANNELS, KINDS, NOTE_MAX, STATUSES, type PrivacyRequest } from "./model";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FormDialogProps {
  call: AdminCall;
  title: string;
  isValid: boolean;
  request: () => AdminRequest;
  onClose: () => void;
  children: ReactNode;
}

/** A record without a confirmation: nothing here changes an account. */
function FormDialog({ call, title, isValid, request, onClose, children }: FormDialogProps) {
  const { t } = useTranslation();
  const save = useAdminAction(call);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isValid && !save.isPending) save.mutate(request(), { onSuccess: onClose });
  };
  return (
    <Dialog title={title} onClose={onClose} isLocked={save.isPending}>
      <form className="pc-form" onSubmit={submit}>
        {children}
        {save.error ? <Notice tone="error">{t(errorKey(save.error))}</Notice> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" onClick={onClose} disabled={save.isPending}>{t("common.cancel")}</Button>
          <Button type="submit" disabled={!isValid} isLoading={save.isPending}>{t("common.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}

function NoteField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useTranslation();
  return <TextField id="privacy-note" label={t("privacy.note")} hint={t("privacy.noteHint")} value={value} maxLength={NOTE_MAX} onChange={(event) => onChange(event.target.value)} />;
}

export function CreateDialog({ call, onClose }: { call: AdminCall; onClose: () => void }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [kind, setKind] = useState<string>(KINDS[0]);
  const [channel, setChannel] = useState<string>(CHANNELS[0]);
  const [receivedOn, setReceivedOn] = useState(today());
  const [note, setNote] = useState("");
  const options = (prefix: string, values: readonly string[]) => values.map((value) => ({ value, label: t(`privacy.${prefix}.${value}`) }));
  return (
    <FormDialog
      call={call}
      title={t("privacy.add")}
      isValid={EMAIL.test(email.trim()) && receivedOn !== "" && receivedOn <= today()}
      request={() => ({ action: "privacy.create", input: { kind, channel, requesterEmail: email.trim(), receivedOn, note: note.trim() || null } })}
      onClose={onClose}
    >
      <TextField id="privacy-email" label={t("privacy.email")} type="email" autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} />
      <SelectField id="privacy-kind" label={t("privacy.kindLabel")} value={kind} options={options("kind", KINDS)} onChange={setKind} />
      <SelectField id="privacy-channel" label={t("privacy.channelLabel")} value={channel} options={options("channel", CHANNELS)} onChange={setChannel} />
      <TextField id="privacy-received" label={t("privacy.received")} type="date" max={today()} value={receivedOn} onChange={(event) => setReceivedOn(event.target.value)} />
      <NoteField value={note} onChange={setNote} />
    </FormDialog>
  );
}

export function UpdateDialog({ call, request, onClose }: { call: AdminCall; request: PrivacyRequest; onClose: () => void }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<string>(request.status);
  const [note, setNote] = useState(request.note ?? "");
  return (
    <FormDialog
      call={call}
      title={t("privacy.editOf", { who: request.requesterEmail })}
      isValid
      request={() => ({ action: "privacy.update", input: { id: request.id, status, note: note.trim() || null } })}
      onClose={onClose}
    >
      <SelectField id="privacy-status" label={t("privacy.statusLabel")} value={status} options={STATUSES.map((value) => ({ value, label: t(`privacy.status.${value}`) }))} onChange={setStatus} />
      <NoteField value={note} onChange={setNote} />
    </FormDialog>
  );
}
