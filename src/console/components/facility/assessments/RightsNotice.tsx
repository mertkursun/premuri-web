import { ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";

/** Always above the editor: the facility writes its own questions; licensed scales are not copied in. */
export function RightsNotice() {
  const { t } = useTranslation("console");
  return (
    <p className="pc-assess-rights" role="note">
      <ShieldCheck size={18} aria-hidden="true" />
      <span>{t("facility.g2bAssess.rights")}</span>
    </p>
  );
}

/** Under every result: what the number is, and what it is not. */
export function ScoreDisclaimer() {
  const { t } = useTranslation("console");
  return <p className="pc-assess-note">{t("facility.g2bAssess.disclaimer")}</p>;
}
