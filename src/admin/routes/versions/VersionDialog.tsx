import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Notice } from "../../../console/components/ui/Notice";
import { TextField } from "../../../console/components/ui/TextField";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { errorKey } from "../../errors";
import type { AdminCall } from "../../services/call";
import { useAdminAction } from "../../services/useAdmin";
import { isVersion, type VersionSetting } from "./model";

export function VersionDialog({ call, setting, onClose }: { call: AdminCall; setting: VersionSetting; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useAdminAction(call);
  const [minimum, setMinimum] = useState(setting.minVersion ?? "");
  const [isReporting, setIsReporting] = useState(setting.isReporting);
  const [typed, setTyped] = useState("");
  const value = minimum.trim();
  const isBad = value !== "" && !isVersion(value);
  const confirm = (reason: string) =>
    save.mutate(
      {
        action: "versions.set",
        input: { platform: setting.platform, minVersion: value || null, isReporting, confirm: value || null },
        reason,
      },
      { onSuccess: onClose },
    );
  return (
    <ConfirmDialog
      title={t("versions.editOf", { os: t(`versions.os.${setting.platform}`) })}
      description={t("versions.editText")}
      isValid={!isBad && (value === "" || typed === value)}
      confirmLabel={t("versions.apply")}
      isBusy={save.isPending}
      onConfirm={confirm}
      onClose={onClose}
    >
      <TextField id="version-min" label={t("versions.min")} hint={t("versions.minHint")} value={minimum} error={isBad ? t("versions.invalid") : null} onChange={(event) => setMinimum(event.target.value)} />
      {value !== "" && !isBad ? (
        <TextField id="version-again" label={t("confirm.phrase", { phrase: value })} value={typed} autoComplete="off" onChange={(event) => setTyped(event.target.value)} />
      ) : null}
      <label className="pc-checks">
        <input type="checkbox" checked={isReporting} onChange={(event) => setIsReporting(event.target.checked)} />
        {t("versions.reportingLabel")}
      </label>
      {save.error ? <Notice tone="error">{t(errorKey(save.error))}</Notice> : null}
    </ConfirmDialog>
  );
}
