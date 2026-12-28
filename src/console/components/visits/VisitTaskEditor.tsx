import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { useVisitTasks } from "../../hooks/useVisitTasks";
import { canManageStaff } from "../../lib/staffModel";
import { isMissingFunction } from "../../services/facility/call";
import { saveVisitTask } from "../../services/visitTasks";
import { VISIT_TASK_SORT_MAX, VISIT_TASK_TITLE_MAX, type VisitTask } from "../../types/homeGaps2";
import { Button } from "../ui/Button";
import { LoadError, LoadingState, OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";
import { ArchiveVisitTaskDialog, RenameVisitTaskDialog } from "./VisitTaskDialogs";

interface OpenTaskDialog { kind: "rename" | "archive"; task: VisitTask }

/**
 * What a carer is asked to do in every visit to this patient: add, rename, order, archive (CARE-HOME-API §12.8). Every console
 * role reads it; owner, manager and coordinator change it (the server decides).
 */
export function VisitTaskEditor({ orgPatientId }: { orgPatientId: string }) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const tasks = useVisitTasks(orgId, orgPatientId);
  const [title, setTitle] = useState("");
  const [dialog, setDialog] = useState<OpenTaskDialog | null>(null);
  const { run, isPending, error, reset } = useOrgAction();
  if (!tasks.data) {
    if (!tasks.error) return <LoadingState />;
    /* A patient who has no visit tasks (a facility resident), or a server without the feature: the card is not drawn. */
    return tasks.error.code === "NOT_FOUND" || isMissingFunction(tasks.error) ? null : <LoadError error={tasks.error} onRetry={() => void tasks.refetch()} />;
  }
  const canEdit = canManageStaff(role) || role === "coordinator";
  const active = tasks.data.filter((task) => task.isActive);
  const refresh = [keys.visitTasks(orgId, orgPatientId)];
  const add = async () => {
    const text = title.trim();
    if (isPending || text === "") return;
    const result = await run(() => saveVisitTask(orgPatientId, null, text, Math.min(active.length, VISIT_TASK_SORT_MAX)), refresh);
    if (result.ok) setTitle("");
  };
  /* The two neighbours trade places: each is saved with the other's position in the list. */
  const move = async (index: number, step: -1 | 1) => {
    const task = active[index];
    const other = active[index + step];
    if (isPending || !task || !other) return;
    const first = await run(() => saveVisitTask(orgPatientId, task.id, task.title, index + step));
    if (first.ok) await run(() => saveVisitTask(orgPatientId, other.id, other.title, index), refresh);
  };
  const row = (task: VisitTask, index: number) => (
    <li key={task.id}>
      <p>{task.title}</p>
      {canEdit ? (
        <div className="pc-actions">
          <button type="button" className="pc-icon-btn pc-icon-btn--sm" aria-label={t("visitTasks.up", { title: task.title })} disabled={isPending || index === 0} onClick={() => void move(index, -1)}><ArrowUp size={16} aria-hidden="true" /></button>
          <button type="button" className="pc-icon-btn pc-icon-btn--sm" aria-label={t("visitTasks.down", { title: task.title })} disabled={isPending || index === active.length - 1} onClick={() => void move(index, 1)}><ArrowDown size={16} aria-hidden="true" /></button>
          <Button size="sm" variant="ghost" disabled={isPending} aria-label={t("visitTasks.renameOf", { title: task.title })} onClick={() => setDialog({ kind: "rename", task })}>{t("visitTasks.rename")}</Button>
          <Button size="sm" variant="ghost" disabled={isPending} aria-label={t("visitTasks.archiveOf", { title: task.title })} onClick={() => setDialog({ kind: "archive", task })}>{t("visitTasks.archive")}</Button>
        </div>
      ) : null}
    </li>
  );
  return (
    <section className="pc-card pc-block" aria-labelledby="visit-tasks-title">
      <h3 className="pc-subtitle" id="visit-tasks-title">{t("visitTasks.title")}</h3>
      {active.length === 0 ? <p className="pc-caption">{t("visitTasks.empty")}</p> : <ul className="pc-g2-rows">{active.map(row)}</ul>}
      {error ? <OrgErrorNotice error={error} /> : null}
      {canEdit ? (
        <form
          className="pc-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void add();
          }}
        >
          <TextField id="visit-task-new" label={t("visitTasks.newLabel")} value={title} maxLength={VISIT_TASK_TITLE_MAX} autoComplete="off" onChange={(event) => { setTitle(event.target.value); reset(); }} />
          <div className="pc-form__actions">
            <Button type="submit" size="sm" variant="outline" isLoading={isPending} disabled={title.trim() === ""}><Plus size={16} aria-hidden="true" />{t("visitTasks.add")}</Button>
          </div>
        </form>
      ) : null}
      {dialog?.kind === "rename" ? <RenameVisitTaskDialog task={dialog.task} orgPatientId={orgPatientId} refresh={refresh} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === "archive" ? <ArchiveVisitTaskDialog task={dialog.task} refresh={refresh} onClose={() => setDialog(null)} /> : null}
    </section>
  );
}
