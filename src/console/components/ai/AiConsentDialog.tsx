import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ROUTES } from "../../../config/site";
import { AI_NS } from "../../i18n/ns";
import { grantAiConsent } from "../../services/consoleAi";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";

/** Asked at the first "Summarize" of a person who has not allowed AI for the account (DESIGN-CONSOLE-AI §2.2). */
export function AiConsentDialog({ onClose, onGranted }: { onClose: () => void; onGranted: () => void }) {
  const { t } = useTranslation(AI_NS);
  const [isSaving, setIsSaving] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const allow = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setHasFailed(false);
    const isGranted = await grantAiConsent();
    setIsSaving(false);
    if (isGranted) onGranted();
    else setHasFailed(true);
  };
  return (
    <Dialog title={t("consent.title")} onClose={onClose} isLocked={isSaving}>
      <ul className="pc-aiconsent">
        {(["sent", "notSent", "recipient", "account"] as const).map((key) => <li key={key}>{t(`consent.${key}`)}</li>)}
      </ul>
      <p>
        <a className="pc-link" href={ROUTES.privacy} target="_blank" rel="noopener noreferrer">{t("consent.privacy")}</a>
      </p>
      {hasFailed ? <Notice tone="error">{t("consent.failed")}</Notice> : null}
      <div className="pc-dialog__actions">
        <Button variant="ghost" disabled={isSaving} onClick={onClose}>{t("consent.later")}</Button>
        <Button isLoading={isSaving} onClick={() => void allow()}>{t("consent.allow")}</Button>
      </div>
    </Dialog>
  );
}
