import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFocusFirstError } from "../../hooks/useFocusFirstError";
import { useOrgAction } from "../../hooks/useOrgAction";
import { DEFAULT_THRESHOLDS, readThresholds, THRESHOLD_FIELDS, THRESHOLD_LIMITS, toDraft, type ThresholdField, type ThresholdProblem } from "../../lib/loadModel";
import type { OrgResult } from "../../services/orgSession";
import type { LoadThresholds as Thresholds } from "../../types/load";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";

interface LoadThresholdsProps {
  current: Thresholds;
  onSave: (value: Thresholds) => Promise<OrgResult<unknown>>;
  onClose: () => void;
}

/** The six numbers that set the levels, each with its unit under the field. */
export function LoadThresholds({ current, onSave, onClose }: LoadThresholdsProps) {
  const { t } = useTranslation("console");
  const [draft, setDraft] = useState(() => toDraft(current));
  const [problems, setProblems] = useState<Partial<Record<ThresholdField, ThresholdProblem>>>({});
  const { run, isPending, error, reset } = useOrgAction();
  const { formRef, focusFirstError } = useFocusFirstError();
  const submit = async () => {
    if (isPending) return;
    const read = readThresholds(draft);
    setProblems(read.ok ? {} : read.problems);
    if (!read.ok) return focusFirstError();
    const result = await run(() => onSave(read.value));
    if (result.ok) onClose();
  };
  return (
    <Dialog title={t("load.thresholds.title")} onClose={onClose} isLocked={isPending}>
      <form
        ref={formRef}
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="pc-load__fields">
          {THRESHOLD_FIELDS.map((field) => {
            const problem = problems[field];
            return (
              <TextField
                key={field}
                id={`load-${field}`}
                label={t(`load.thresholds.${field}.label`)}
                hint={t(`load.thresholds.${field}.unit`, THRESHOLD_LIMITS[field])}
                inputMode="numeric"
                autoComplete="off"
                value={draft[field]}
                error={problem ? t(problem === "order" ? "load.thresholds.order" : "load.thresholds.range", THRESHOLD_LIMITS[field]) : null}
                onChange={(event) => {
                  setDraft({ ...draft, [field]: event.target.value });
                  setProblems({ ...problems, [field]: undefined });
                  reset();
                }}
              />
            );
          })}
        </div>
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={() => { setDraft(toDraft(DEFAULT_THRESHOLDS)); setProblems({}); reset(); }}>{t("load.thresholds.defaults")}</Button>
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{t("load.thresholds.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}
