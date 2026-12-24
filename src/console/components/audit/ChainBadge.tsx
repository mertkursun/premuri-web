import { Loader, ShieldAlert, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Formatter } from "../../lib/format";
import type { OrgError } from "../../services/errors";
import type { ChainResult } from "../../types/org";
import { Button } from "../ui/Button";
import { OrgErrorNotice } from "../ui/states";

interface ChainBadgeProps {
  result: ChainResult | undefined;
  error: OrgError | null;
  isChecking: boolean;
  checkedAt: number;
  format: Formatter;
  onCheck: () => void;
  onShowBroken: (id: number) => void;
}

/** The tamper check of the whole log: checking, verified, or broken as a full-width alert (DESIGN-CONSOLE §8.15). */
export function ChainBadge({ result, error, isChecking, checkedAt, format, onCheck, onShowBroken }: ChainBadgeProps) {
  const { t } = useTranslation("console");
  const again = <Button variant="ghost" size="sm" disabled={isChecking} onClick={onCheck}>{t("audit.verifyAgain")}</Button>;
  if (isChecking) {
    return (
      <p className="pc-chain" role="status">
        <Loader className="pc-spin" size={18} aria-hidden="true" />
        {t("audit.verifying")}
      </p>
    );
  }
  if (error) return <OrgErrorNotice error={error} action={error.code === "NOT_ALLOWED" ? undefined : again} />;
  if (!result) return null;
  if (!result.isOk) {
    const { firstBadId } = result;
    return (
      <div className="pc-chain pc-chain--broken" role="alert">
        <ShieldAlert size={20} aria-hidden="true" />
        <p>{firstBadId === null ? t("audit.brokenSomewhere") : t("audit.broken", { id: format.number(firstBadId) })}</p>
        {firstBadId === null ? null : <Button variant="outline" size="sm" onClick={() => onShowBroken(firstBadId)}>{t("audit.showBroken")}</Button>}
        <Button variant="outline" size="sm" onClick={onCheck}>{t("audit.verifyAgain")}</Button>
      </div>
    );
  }
  return (
    <div className="pc-chain pc-chain--ok" role="status">
      <ShieldCheck size={18} aria-hidden="true" />
      <span className="pc-num">{t("audit.verified", { time: format.dateTime(new Date(checkedAt).toISOString()), count: result.checked })}</span>
      {again}
    </div>
  );
}
