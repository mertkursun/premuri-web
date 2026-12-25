import { BellOff, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNotifyRules, useStaff } from "../../hooks/orgQueries";
import { showFlash } from "../../hooks/flash";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { canAddStep, changeCount, DEFAULT_RULES, dropStep, nextStep, putRule, ruleProblems, stepsOf, type RuleProblem } from "../../lib/notifyModel";
import { canManageStaff } from "../../lib/staffModel";
import { saveNotifyRules } from "../../services/notifications";
import { CONSOLE_ROLES } from "../../types/org";
import { NOTIFY_KINDS, NOTIFY_STEPS, type NotifyKind, type NotifyRule, type NotifyStep } from "../../types/notify";
import { SettingsCard } from "../settings/SettingsCard";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { EmptyState, LoadError, LoadingState, OrgErrorNotice } from "../ui/states";
import { RuleStepEditor } from "./RuleStepEditor";
import { useRuleText } from "./useRuleText";

const EDITOR_ID = "notify-rule-editor";
const cellId = (kind: NotifyKind, step: NotifyStep): string => `notify-cell-${kind}-${step}`;
type Editing = { rule: NotifyRule; isNew: boolean };

/** Settings › Notification management (gap plan G22): who is told about which kind of alert, after how long. Owner and manager write, a coordinator reads. */
export function NotifyRulesSection({ onDirty }: { onDirty: (section: string, isDirty: boolean) => void }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const rules = useNotifyRules(orgId);
  return (
    <SettingsCard id="settings-notifyRules" title={t("settings.notifyRules.title")} lead={t("notify.rules.lead")}>
      {rules.data ? <RulesForm key={rules.dataUpdatedAt} saved={rules.data} onDirty={onDirty} /> : rules.error ? <LoadError error={rules.error} onRetry={() => void rules.refetch()} /> : <LoadingState />}
    </SettingsCard>
  );
}

function RulesForm({ saved, onDirty }: { saved: readonly NotifyRule[]; onDirty: (section: string, isDirty: boolean) => void }) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const canEdit = canManageStaff(role);
  const staff = useStaff(orgId);
  const text = useRuleText();
  const saving = useOrgAction();
  const [draft, setDraft] = useState<readonly NotifyRule[]>(saved);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [problems, setProblems] = useState<readonly RuleProblem[]>([]);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const returnTo = useRef<string | null>(null);
  const changes = changeCount(saved, draft);
  useEffect(() => onDirty("notifyRules", changes > 0), [onDirty, changes]);
  useEffect(() => () => onDirty("notifyRules", false), [onDirty]);
  const emptyRoles = staff.data ? CONSOLE_ROLES.filter((item) => !staff.data.some((member) => member.status === "active" && member.role === item)) : null;
  const kindName = (kind: NotifyKind): string => t(`notify.kind.${kind}`);

  const close = () => {
    const id = returnTo.current;
    setEditing(null);
    /* The cell may have been replaced by another one (a removed step): the focus goes to what stands in its place. */
    window.requestAnimationFrame(() => (id ? document.getElementById(id) : null)?.focus());
  };
  const open = (rule: NotifyRule, isNew: boolean) => {
    returnTo.current = cellId(rule.kind, rule.step);
    setEditing({ rule, isNew });
  };
  const change = (next: readonly NotifyRule[]) => {
    setDraft(next);
    setProblems([]);
    saving.reset();
    close();
  };
  const store = async (next: readonly NotifyRule[]) => {
    if (saving.isPending) return;
    const found = ruleProblems(next);
    setProblems(found);
    if (found.length > 0) return;
    const result = await saving.run(() => saveNotifyRules(orgId, next), [keys.notifyRules(orgId)]);
    if (!result.ok) return;
    setDraft(next);
    showFlash(t("notify.rules.saved"));
  };

  if (saved.length === 0 && draft.length === 0 && !editing) {
    return (
      <>
        <EmptyState
          icon={BellOff}
          title={t("notify.rules.emptyTitle")}
          body={t(canEdit ? "notify.rules.emptyBody" : "notify.rules.emptyBodyReader")}
          action={canEdit ? <Button isLoading={saving.isPending} onClick={() => void store(DEFAULT_RULES)}>{t("notify.rules.loadDefaults")}</Button> : undefined}
        />
        {saving.error ? <OrgErrorNotice error={saving.error} /> : null}
      </>
    );
  }

  const isOpen = (kind: NotifyKind, step: NotifyStep): boolean => editing?.rule.kind === kind && editing.rule.step === step;
  const cell = (kind: NotifyKind, step: NotifyStep) => {
    const steps = stepsOf(draft, kind);
    const rule = steps.find((item) => item.step === step);
    if (rule) {
      const lines = (
        <>
          <span className="pc-rule-cell__who">{text.targets(rule)}</span>
          <span className="pc-rule-cell__how pc-num">{text.how(rule)}</span>
        </>
      );
      if (!canEdit) return <span className="pc-rule-cell">{lines}</span>;
      return (
        <button
          type="button"
          className="pc-rule-cell pc-rule-cell--button"
          id={cellId(kind, step)}
          aria-label={t("notify.rules.cellLabel", { kind: kindName(kind), step, targets: text.targets(rule), how: text.how(rule) })}
          aria-expanded={isOpen(kind, step)}
          aria-controls={isOpen(kind, step) ? EDITOR_ID : undefined}
          onClick={() => open(rule, false)}
        >
          {lines}
        </button>
      );
    }
    /* Only the step right after the last one can be added: no third step without a second. */
    if (!canEdit || step !== steps.length + 1 || !canAddStep(draft, kind)) return null;
    return (
      <button type="button" className="pc-rule-cell pc-rule-cell--add" id={cellId(kind, step)} aria-label={t("notify.rules.addLabel", { kind: kindName(kind), step })} aria-expanded={isOpen(kind, step)} aria-controls={isOpen(kind, step) ? EDITOR_ID : undefined} onClick={() => open(nextStep(draft, kind), true)}>
        <Plus size={14} aria-hidden="true" />
        {t("notify.rules.add")}
      </button>
    );
  };

  return (
    <>
      {canEdit ? null : <Notice tone="lock">{t("notify.rules.readOnly")}</Notice>}
      <div className="pc-rules__scroll">
        <table className="pc-rules">
          <caption className="pc-sr">{t("notify.rules.caption")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("notify.rules.col.kind")}</th>
              {NOTIFY_STEPS.map((step) => <th key={step} scope="col">{t("notify.rules.col.step", { step })}</th>)}
            </tr>
          </thead>
          <tbody>
            {NOTIFY_KINDS.map((kind) => (
              <tr key={kind}>
                <th scope="row">{kindName(kind)}</th>
                {NOTIFY_STEPS.map((step) => <td key={step}>{cell(kind, step)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing ? (
        <RuleStepEditor
          key={`${editing.rule.kind}-${editing.rule.step}`}
          id={EDITOR_ID}
          rule={editing.rule}
          emptyRoles={emptyRoles}
          onRemove={editing.isNew ? undefined : () => change(dropStep(draft, editing.rule.kind, editing.rule.step))}
          onDone={(next) => change(putRule(draft, next))}
          onCancel={close}
        />
      ) : null}
      {problems.length > 0 ? (
        <ul className="pc-rules__problems" role="alert">
          {problems.map((problem) => (
            <li className="pc-field__error" key={`${problem.kind}-${problem.step}-${problem.code}`}>
              {t(`notify.rules.problem.${problem.code}`, { kind: kindName(problem.kind), step: problem.step, before: problem.step - 1, min: problem.code === "order" ? problem.min : 0 })}
            </li>
          ))}
        </ul>
      ) : null}
      {saving.error ? <OrgErrorNotice error={saving.error} /> : null}
      {canEdit ? (
        <div className="pc-rules__foot">
          <p className="pc-caption pc-num" role="status">{changes > 0 ? t("notify.rules.unsaved", { count: changes }) : null}</p>
          <div className="pc-actions">
            <Button variant="ghost" disabled={saving.isPending} onClick={() => setIsResetOpen(true)}>{t("notify.rules.reset")}</Button>
            <Button isLoading={saving.isPending} onClick={() => void store(draft)}>{t("notify.rules.save")}</Button>
          </div>
        </div>
      ) : null}
      {isResetOpen ? (
        <Dialog title={t("notify.rules.resetTitle")} onClose={() => setIsResetOpen(false)} isLocked={saving.isPending}>
          <p>{t("notify.rules.resetBody", { count: NOTIFY_KINDS.length })}</p>
          <div className="pc-dialog__actions">
            <Button variant="ghost" disabled={saving.isPending} onClick={() => setIsResetOpen(false)}>{t("common.cancel")}</Button>
            <Button
              isLoading={saving.isPending}
              onClick={() => {
                setIsResetOpen(false);
                void store(DEFAULT_RULES);
              }}
            >
              {t("notify.rules.reset")}
            </Button>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}
