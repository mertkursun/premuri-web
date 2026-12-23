import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { clearRecoveryUse, LOW_RECOVERY_CODES, peekRecoveryUse } from "../../routes/login/recoveryNotice";
import { Notice } from "../ui/Notice";

/** Once, after a backup-code sign-in: how many codes are left, and a warning when few remain (DESIGN-CONSOLE §8.2 M2). */
export function RecoveryBanner() {
  const { t } = useTranslation("console");
  const [remaining] = useState(peekRecoveryUse);
  useEffect(clearRecoveryUse, []);
  if (remaining === null) return null;
  return (
    <div className="pc-shell__banner">
      <Notice tone={remaining <= LOW_RECOVERY_CODES ? "error" : "info"} icon="info">
        {t("backup.used", { count: remaining })} {remaining <= LOW_RECOVERY_CODES ? t("backup.low") : ""}
      </Notice>
    </div>
  );
}
