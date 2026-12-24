import { useTranslation } from "react-i18next";
import { seatLevel } from "../../lib/staffModel";

/** Caregiver seats `n / limit`. Without an answer about the limit only the used seats are shown. */
export function SeatMeter({ used, limit }: { used: number; limit: number | null }) {
  const { t } = useTranslation("console");
  if (limit === null) return <p className="pc-seats pc-num">{t("staff.seatsUsed", { count: used })}</p>;
  const level = seatLevel(used, limit);
  return (
    <div className={`pc-seats pc-seats--${level}`}>
      <p className="pc-num" id="seat-label">{t("staff.seats", { used, limit })}</p>
      <meter aria-labelledby="seat-label" min={0} max={Math.max(limit, 1)} value={Math.min(used, limit)} />
      {level === "low" ? <p className="pc-cell-warning pc-num">{t("staff.seatsLow", { count: limit - used })}</p> : null}
      {level === "full" ? <p className="pc-cell-warning">{t("staff.seatsFull")}</p> : null}
    </div>
  );
}
