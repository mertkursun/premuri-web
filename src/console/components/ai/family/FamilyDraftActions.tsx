import { Copy, Mail, MessageCircle } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { AI_NS } from "../../../i18n/ns";
import { Button } from "../../ui/Button";

interface Props { text: string; phone: string | null; isConfirmed: boolean; isLocked: boolean; onConfirm: (isOn: boolean) => void }

/** A person approves the exact text before it can leave; the console itself sends nothing. */
export function FamilyDraftActions({ text, phone, isConfirmed, isLocked, onConfirm }: Props) {
  const { t } = useTranslation(AI_NS);
  const hintId = useId();
  /* Bound to the copied text, so an edit after copying takes the line away. */
  const [copy, setCopy] = useState<{ text: string; isOk: boolean } | null>(null);
  const attempt = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopy({ text, isOk: true });
    } catch {
      setCopy({ text, isOk: false });
    }
  };
  const open = (url: string) => window.location.assign(url);
  const gated = (action: () => void) => ({
    "aria-disabled": !isConfirmed || undefined,
    "aria-describedby": isConfirmed ? undefined : hintId,
    onClick: () => {
      if (isConfirmed) action();
    },
  });
  const digits = phone?.replace(/[^\d+]/g, "") ?? "";

  return (
    <div className="pc-family__send">
      <label className="pc-option">
        <input type="checkbox" checked={isConfirmed} disabled={isLocked} onChange={(event) => onConfirm(event.target.checked)} />
        <span>{t("family.confirm")}</span>
      </label>
      <p className="pc-caption">{t("family.noSend")}</p>
      {isConfirmed ? null : <p id={hintId} className="pc-caption">{t("family.confirmFirst")}</p>}
      <div className="pc-actions">
        <Button variant="outline" {...gated(() => open(`mailto:?body=${encodeURIComponent(text)}`))}><Mail size={16} aria-hidden="true" />{t("family.email")}</Button>
        {digits ? <Button variant="outline" {...gated(() => open(`sms:${digits}?&body=${encodeURIComponent(text)}`))}><MessageCircle size={16} aria-hidden="true" />{t("family.sms")}</Button> : null}
        <Button {...gated(() => void attempt())}><Copy size={16} aria-hidden="true" />{t("family.copy")}</Button>
      </div>
      <p className="pc-caption" role="status">{copy?.text === text ? t(copy.isOk ? "family.copied" : "family.copyFailed") : ""}</p>
    </div>
  );
}
