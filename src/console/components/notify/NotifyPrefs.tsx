import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { showFlash } from "../../hooks/flash";
import { useMyNotifyPrefs } from "../../hooks/orgQueries";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { MAX_QUIET_HOURS, quietProblem, type QuietProblem } from "../../lib/notifyModel";
import { saveMyNotifyPrefs } from "../../services/notifications";
import { NOTIFY_KINDS, type NotifyKind, type NotifyPrefs } from "../../types/notify";
import { SettingsCard } from "../settings/SettingsCard";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { LoadError, LoadingState, OrgErrorNotice } from "../ui/states";
import { TextField } from "../ui/TextField";

type DirtyGuard = (section: string, isDirty: boolean) => void;

/** Settings › My notifications (gap plan G23): the signed-in person's own e-mail kinds and quiet hours in this organization. */
export function NotifyPrefsSection({ onDirty }: { onDirty: DirtyGuard }) {
  const { t } = useTranslation("console");
  const { orgId, userId } = useOrgScope();
  const prefs = useMyNotifyPrefs(orgId, userId);
  return (
    <SettingsCard id="settings-myNotify" title={t("settings.myNotify.title")} lead={t("notify.prefs.lead")}>
      {prefs.data ? <PrefsForm key={prefs.dataUpdatedAt} saved={prefs.data} onDirty={onDirty} /> : prefs.error ? <LoadError error={prefs.error} onRetry={() => void prefs.refetch()} /> : <LoadingState />}
    </SettingsCard>
  );
}

function PrefsForm({ saved, onDirty }: { saved: NotifyPrefs; onDirty: DirtyGuard }) {
  const { t } = useTranslation("console");
  const { orgId, userId } = useOrgScope();
  const saving = useOrgAction();
  const isLocked = (kind: NotifyKind): boolean => saved.lockedKinds.includes(kind);
  /* A locked kind is always on, whatever the stored row says. */
  const [kinds, setKinds] = useState<readonly NotifyKind[]>(() => NOTIFY_KINDS.filter((kind) => isLocked(kind) || saved.emailKinds.includes(kind)));
  const [quietFrom, setQuietFrom] = useState(saved.quietFrom ?? "");
  const [quietTo, setQuietTo] = useState(saved.quietTo ?? "");
  const [problem, setProblem] = useState<QuietProblem | null>(null);
  const isDirty = quietFrom !== (saved.quietFrom ?? "") || quietTo !== (saved.quietTo ?? "") || NOTIFY_KINDS.some((kind) => kinds.includes(kind) !== (isLocked(kind) || saved.emailKinds.includes(kind)));
  useEffect(() => onDirty("myNotify", isDirty), [onDirty, isDirty]);
  useEffect(() => () => onDirty("myNotify", false), [onDirty]);
  const touch = () => {
    setProblem(null);
    saving.reset();
  };
  const submit = async () => {
    if (saving.isPending) return;
    const found = quietProblem(quietFrom, quietTo);
    setProblem(found);
    if (found) return;
    const result = await saving.run(() => saveMyNotifyPrefs(orgId, kinds, quietFrom || null, quietTo || null), [keys.notifyPrefs(orgId, userId)]);
    if (result.ok) showFlash(t("notify.prefs.saved"));
  };
  return (
    <form
      className="pc-form pc-stack"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <fieldset className="pc-fieldset">
        <legend>{t("notify.prefs.kinds")}</legend>
        {NOTIFY_KINDS.map((kind) => (
          <div className="pc-check" key={kind}>
            <input
              id={`notify-kind-${kind}`}
              type="checkbox"
              checked={kinds.includes(kind)}
              disabled={isLocked(kind)}
              aria-describedby={isLocked(kind) ? `notify-kind-${kind}-why` : undefined}
              onChange={(event) => {
                setKinds(event.target.checked ? [...kinds, kind] : kinds.filter((item) => item !== kind));
                touch();
              }}
            />
            <label htmlFor={`notify-kind-${kind}`}>{t(`notify.kind.${kind}`)}</label>
            {isLocked(kind) ? <p className="pc-caption pc-prefs__why" id={`notify-kind-${kind}-why`}>{t("notify.prefs.locked")}</p> : null}
          </div>
        ))}
      </fieldset>
      <div className="pc-prefs__quiet">
        <TextField id="notify-quiet-from" type="time" label={t("notify.prefs.quietFrom")} value={quietFrom} onChange={(event) => { setQuietFrom(event.target.value); touch(); }} />
        <TextField id="notify-quiet-to" type="time" label={t("notify.prefs.quietTo")} value={quietTo} hint={t("notify.prefs.quietHint", { timeZone: saved.timeZone })} error={problem ? t(`notify.prefs.${problem}`, { hours: MAX_QUIET_HOURS }) : null} onChange={(event) => { setQuietTo(event.target.value); touch(); }} />
      </div>
      <Notice tone="info">{t("notify.prefs.sosNote")}</Notice>
      {saving.error ? <OrgErrorNotice error={saving.error} /> : null}
      <div className="pc-form__actions">
        <Button type="submit" isLoading={saving.isPending}>{t("notify.prefs.save")}</Button>
      </div>
    </form>
  );
}
