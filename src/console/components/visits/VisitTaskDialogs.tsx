import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrgAction } from "../../hooks/useOrgAction";
import { archiveVisitTask, saveVisitTask } from "../../services/visitTasks";
import { VISIT_TASK_TITLE_MAX, type VisitTask } from "../../types/homeGaps2";
import { ConfirmDialog } from "../facility/ConfirmDialog";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";

interface TaskDialogProps {
  task: VisitTask;
  refresh: readonly (readonly unknown[])[];
  onClose: () => void;
}

/** A new name for a task; its place in the list stays. Marks of earlier visits keep the name of their time. */
export function RenameVisitTaskDialog({ task, orgPatientId, refresh, onClose }: TaskDialogProps & { orgPatientId: string }) {
  const { t } = useTranslation("console");
  const [title, setTitle] = useState(task.title);
  const { run, isPending, error, reset } = useOrgAction();
  const text = title.trim();
  const save = async () => {
    if (isPending || text === "") return;
    if (text === task.title) return onClose();
    const result = await run(() => saveVisitTask(orgPatientId, task.id, text, task.sort), refresh);
    if (result.ok) onClose();
  };
  return (
    <Dialog title={t("visitTasks.renameTitle")} onClose={onClose} isLocked={isPending}>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <TextField id="visit-task-rename" label={t("visitTasks.renameLabel")} hint={t("visitTasks.renameHint")} value={title} maxLength={VISIT_TASK_TITLE_MAX} autoComplete="off" onChange={(event) => { setTitle(event.target.value); reset(); }} />
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending} disabled={text === ""}>{t("visitTasks.renameSave")}</Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Archiving is not undone from the console, so it is asked for once. */
export function ArchiveVisitTaskDialog({ task, refresh, onClose }: TaskDialogProps) {
  const { t } = useTranslation("console");
  return (
    <ConfirmDialog title={t("visitTasks.archiveConfirmTitle", { title: task.title })} confirmLabel={t("visitTasks.archiveConfirm")} isDanger refresh={refresh} onConfirm={() => archiveVisitTask(task.id)} onClose={onClose}>
      <p>{t("visitTasks.archiveConfirmBody")}</p>
    </ConfirmDialog>
  );
}
