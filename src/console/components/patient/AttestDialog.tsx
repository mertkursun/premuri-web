import { useTranslation } from "react-i18next";
import { useAttestation } from "../../hooks/useAttestation";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";
import { AttestFields } from "./AttestFields";

export function AttestDialog({ groupId, onDone, onClose }: { groupId: string; onDone: () => void; onClose: () => void }) {
  const { t } = useTranslation("console");
  const form = useAttestation(groupId, onDone);
  return (
    <Dialog title={t("attest.title")} onClose={onClose} isLocked={form.isPending}>
      <form
        className="pc-form"
        noValidate
        ref={form.formRef}
        onSubmit={(event) => {
          event.preventDefault();
          void form.submit();
        }}
      >
        <p className="pc-caption">{t("attest.lead")}</p>
        <AttestFields value={form.value} errors={form.errors} today={form.today} onChange={form.setValue} />
        {form.error ? <OrgErrorNotice error={form.error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={form.isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={form.isPending}>{t("attest.submit")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
