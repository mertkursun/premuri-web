import { useTranslation } from "react-i18next";
import { downloadCsv } from "../../../console/lib/download";
import { Notice } from "../../../console/components/ui/Notice";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { errorKey } from "../../errors";
import type { AdminCall } from "../../services/call";
import { useAdminAction } from "../../services/useAdmin";
import type { CodeBatch } from "./model";

/** The file goes straight to the download folder; the codes are never drawn on screen. */
export function DownloadDialog({ call, batch, onClose }: { call: AdminCall; batch: CodeBatch; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useAdminAction<{ csv: string }>(call);
  const confirm = (reason: string) =>
    save.mutate({ action: "storecodes.download", input: { batchId: batch.id }, reason }, {
      onSuccess: ({ csv }) => {
        downloadCsv(`premuri-kodlar-${batch.id.slice(0, 8)}.csv`, csv);
        onClose();
      },
    });
  return (
    <ConfirmDialog title={t("codes.download.title")} description={t("codes.download.text", { count: batch.count })}
      confirmLabel={t("codes.download.action")} tone="primary" isBusy={save.isPending} onConfirm={confirm} onClose={onClose}>
      {save.error ? <Notice tone="error">{t(errorKey(save.error))}</Notice> : null}
    </ConfirmDialog>
  );
}
