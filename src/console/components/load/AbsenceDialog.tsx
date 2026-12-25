import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrgAction } from "../../hooks/useOrgAction";
import { absenceProblem, type AbsenceProblem } from "../../lib/loadModel";
import type { OrgResult } from "../../services/orgSession";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";

interface AbsenceDialogProps {
  memberName: string;
  today: string;
  onSave: (startsOn: string, endsOn: string) => Promise<OrgResult<unknown>>;
  onClose: () => void;
}

/** Two dates and nothing else: why somebody is away is neither asked nor stored. */
export function AbsenceDialog({ memberName, today, onSave, onClose }: AbsenceDialogProps) {
  const { t } = useTranslation("console");
  const [startsOn, setStartsOn] = useState(today);
  const [endsOn, setEndsOn] = useState(today);
  const [problem, setProblem] = useState<AbsenceProblem | null>(null);
  const { run, isPending, error, reset } = useOrgAction();
  const isOverlap = error?.code === "ABSENCE_OVERLAP";
  const change = (set: (value: string) => void) => (value: string) => {
    set(value);
    setProblem(null);
    reset();
  };
  const submit = async () => {
    if (isPending) return;
    const found = absenceProblem(startsOn, endsOn, today);
    setProblem(found);
    if (found) return;
    const result = await run(() => onSave(startsOn, endsOn));
    if (result.ok) onClose();
  };
  const endError = problem && problem !== "missing" ? t(`load.absence.problem.${problem}`) : isOverlap ? t("errors.org.ABSENCE_OVERLAP") : null;
  return (
    <Dialog title={t("load.absence.title", { name: memberName })} onClose={onClose} isLocked={isPending}>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <p className="pc-caption">{t("load.absence.note")}</p>
        <TextField id="absence-from" type="date" label={t("load.absence.from")} value={startsOn} error={problem === "missing" && startsOn === "" ? t("load.absence.problem.missing") : null} onChange={(event) => change(setStartsOn)(event.target.value)} />
        <TextField id="absence-to" type="date" label={t("load.absence.to")} value={endsOn} min={startsOn || undefined} error={problem === "missing" && endsOn === "" ? t("load.absence.problem.missing") : endError} onChange={(event) => change(setEndsOn)(event.target.value)} />
        {error && !isOverlap ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{t("load.absence.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
