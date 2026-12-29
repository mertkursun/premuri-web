import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AI_NS } from "../../i18n/ns";
import { grantHealthConsent, HEALTH_CONSENT_VERSION } from "../../services/healthConsent";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";

/**
 * Asked before the first health text leaves and recorded on the server: earlier permissions said notes were not sent
 * (DESIGN-CONSOLE-AI-4 §2).
 */
export function AiHealthNotice({ onClose, onGranted }: { onClose: () => void; onGranted: () => void }) {
  const { t } = useTranslation(AI_NS);
  const [isSaving, setIsSaving] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const allow = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setHasFailed(false);
    /* Never the version the server holds now: a newer one belongs to words this window does not show. */
    const isGranted = await grantHealthConsent(HEALTH_CONSENT_VERSION);
    setIsSaving(false);
    if (isGranted) onGranted();
    else setHasFailed(true);
  };
  return (
    <Dialog title={t("notice.title")} onClose={onClose} isLocked={isSaving}>
      <p>{t("notice.body")}</p>
      <p>{t("notice.record")}</p>
      {hasFailed ? <Notice tone="error">{t("consent.failed")}</Notice> : null}
      <div className="pc-dialog__actions">
        <Button variant="ghost" disabled={isSaving} onClick={onClose}>{t("notice.cancel")}</Button>
        <Button isLoading={isSaving} onClick={() => void allow()}>{t("notice.continue")}</Button>
      </div>
    </Dialog>
  );
}
