import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { isSummaryOnly, MAX_AFTER_MINUTES, MAX_TARGETS, passesQuietHours, ruleProblem, TARGET_ROLE, targetChoices } from "../../lib/notifyModel";
import type { ConsoleRole } from "../../types/org";
import type { NotifyMode, NotifyRule, NotifyTarget } from "../../types/notify";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { SelectField } from "../ui/SelectField";
import { TextField } from "../ui/TextField";

interface RuleStepEditorProps {
  id: string;
  rule: NotifyRule;
  /** Roles nobody in the organization has right now; null while that is not known. */
  emptyRoles: readonly ConsoleRole[] | null;
  /** Absent for a step that is not in the list yet. */
  onRemove?: () => void;
  onDone: (rule: NotifyRule) => void;
  onCancel: () => void;
}

const WHOLE = /^\d{1,3}$/;

/** One step of one kind: who, when, and whether quiet hours are passed over. Nothing changes in the list before "Done". */
export function RuleStepEditor({ id, rule, emptyRoles, onRemove, onDone, onCancel }: RuleStepEditorProps) {
  const { t } = useTranslation("console");
  const [targets, setTargets] = useState<readonly NotifyTarget[]>(rule.targets);
  const [mode, setMode] = useState<NotifyMode>(rule.mode);
  const [minutes, setMinutes] = useState(String(rule.afterMinutes));
  const [dailyAt, setDailyAt] = useState(rule.dailyAt ?? "09:00");
  /* The server always passes an open SOS over quiet hours: the box is ticked and cannot be changed. */
  const isQuietFixed = rule.kind === "sos";
  const [ignoresQuietHours, setIgnoresQuietHours] = useState(passesQuietHours(rule));
  const [problem, setProblem] = useState<"targets" | "range" | "time" | null>(null);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus(), []);
  const title = t("notify.editor.title", { kind: t(`notify.kind.${rule.kind}`), step: rule.step });
  const modes: NotifyMode[] = isSummaryOnly(rule.kind) ? ["daily"] : rule.step === 1 ? ["delay", "daily"] : ["delay"];
  const nobody = (emptyRoles ?? []).filter((role) => targets.some((target) => TARGET_ROLE[target] === role));
  const done = () => {
    const next: NotifyRule = { ...rule, targets: [...targets], mode, ignoresQuietHours: isQuietFixed || ignoresQuietHours, afterMinutes: mode === "delay" && WHOLE.test(minutes.trim()) ? Number(minutes.trim()) : mode === "delay" ? -1 : 0, dailyAt: mode === "daily" ? dailyAt : null };
    const found = ruleProblem(next);
    setProblem(found && found.code !== "summary" ? found.code : null);
    if (!found) onDone(next);
  };
  return (
    <section
      className="pc-rule-editor"
      id={id}
      aria-label={title}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onCancel();
      }}
    >
      <h3 className="pc-subtitle">{title}</h3>
      <fieldset className="pc-fieldset" aria-describedby={problem === "targets" ? `${id}-who-error` : undefined}>
        <legend>{t("notify.editor.who")}</legend>
        <div className="pc-rule-editor__checks">
          {targetChoices(rule).map((target, index) => (
            <div className="pc-check" key={target}>
              <input
                ref={index === 0 ? first : undefined}
                id={`${id}-${target}`}
                type="checkbox"
                checked={targets.includes(target)}
                onChange={(event) => {
                  setTargets(event.target.checked ? [...targets, target] : targets.filter((item) => item !== target));
                  setProblem(null);
                }}
              />
              <label htmlFor={`${id}-${target}`}>{t(`notify.target.${target}`)}</label>
            </div>
          ))}
        </div>
        {problem === "targets" ? <p className="pc-field__error" id={`${id}-who-error`} role="alert">{t(targets.length === 0 ? "notify.editor.noTarget" : "notify.editor.tooMany", { max: MAX_TARGETS })}</p> : null}
      </fieldset>
      <div className="pc-rule-editor__when">
        {modes.length > 1 ? (
          <SelectField<NotifyMode> id={`${id}-mode`} label={t("notify.editor.when")} hint={mode === "daily" ? t("notify.editor.dailyHint") : undefined} value={mode} options={modes.map((value) => ({ value, label: t(`notify.editor.mode.${value}`) }))} onChange={(value) => { setMode(value); setProblem(null); }} />
        ) : null}
        {mode === "delay" ? (
          <TextField id={`${id}-minutes`} label={t("notify.editor.minutes")} hint={t("notify.editor.minutesHint", { max: MAX_AFTER_MINUTES })} inputMode="numeric" autoComplete="off" value={minutes} error={problem === "range" ? t("notify.editor.minutesInvalid", { max: MAX_AFTER_MINUTES }) : null} onChange={(event) => { setMinutes(event.target.value); setProblem(null); }} />
        ) : (
          <TextField id={`${id}-time`} type="time" label={t("notify.editor.time")} hint={t("notify.editor.timeHint")} value={dailyAt} error={problem === "time" ? t("notify.editor.timeMissing") : null} onChange={(event) => { setDailyAt(event.target.value); setProblem(null); }} />
        )}
      </div>
      <p className="pc-caption">{t("notify.editor.channel")}</p>
      <div className="pc-check">
        <input id={`${id}-quiet`} type="checkbox" checked={isQuietFixed || ignoresQuietHours} disabled={isQuietFixed} aria-describedby={isQuietFixed ? `${id}-quiet-why` : undefined} onChange={(event) => setIgnoresQuietHours(event.target.checked)} />
        <label htmlFor={`${id}-quiet`}>{t("notify.editor.quiet")}</label>
        {isQuietFixed ? <p className="pc-caption pc-prefs__why" id={`${id}-quiet-why`}>{t("notify.editor.quietSos")}</p> : null}
      </div>
      {nobody.map((role) => <Notice key={role} tone="info">{t("notify.editor.nobody", { role: t(`notify.editor.roleName.${role}`) })}</Notice>)}
      <div className="pc-actions pc-rule-editor__actions">
        {onRemove ? <Button variant="ghost" onClick={onRemove}>{t("notify.editor.remove")}</Button> : null}
        <Button variant="ghost" onClick={onCancel}>{t("common.cancel")}</Button>
        <Button variant="outline" onClick={done}>{t("notify.editor.done")}</Button>
      </div>
    </section>
  );
}
