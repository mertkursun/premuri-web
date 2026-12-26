import { useTranslation } from "react-i18next";
import { Button } from "../../ui/Button";

interface PagerProps { offset: number; shown: number; total: number; pageSize: number; isBusy: boolean; onMove: (offset: number) => void }

/** "51–100 / 132" with the way to the page before and after. Each move is one read on the server. */
export function Pager({ offset, shown, total, pageSize, isBusy, onMove }: PagerProps) {
  const { t } = useTranslation("console");
  if (total <= pageSize && offset === 0) return null;
  return (
    <nav className="pc-meds__pager" aria-label={t("facility.meds.pager.label")}>
      <p className="pc-caption pc-num" role="status">{t("facility.meds.pager.range", { from: shown === 0 ? 0 : offset + 1, to: offset + shown, total })}</p>
      <div className="pc-actions">
        <Button variant="outline" size="sm" disabled={isBusy || offset === 0} onClick={() => onMove(Math.max(0, offset - pageSize))}>{t("facility.meds.pager.previous")}</Button>
        <Button variant="outline" size="sm" disabled={isBusy || offset + shown >= total} onClick={() => onMove(offset + pageSize)}>{t("facility.meds.pager.next")}</Button>
      </div>
    </nav>
  );
}
