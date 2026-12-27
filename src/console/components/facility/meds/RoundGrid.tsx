import { Ban, BellRing, Check, CircleDashed, Clock, Minus, TriangleAlert, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cellOf, roundColumns, roundKey } from "../../../lib/facility/rounds";
import { ROUND_MAIN_KEYS, type RoundAlertStatus, type RoundCell, type RoundCountKey, type RoundStatus } from "../../../types/facilityRounds";
import { Tag } from "../../ui/Tag";

/** One shape per count: the grid reads without colour. */
const COUNT_ICON: Record<Exclude<RoundCountKey, "planned">, LucideIcon> = { given: Check, not_given: Ban, pending: CircleDashed, late: TriangleAlert, not_expected: Minus, postponed: Clock };
const ALERT_TONE: Record<RoundAlertStatus, "danger" | "warning" | "neutral"> = { open: "danger", acknowledged: "warning", resolved: "neutral" };

function Count({ id, count }: { id: Exclude<RoundCountKey, "planned">; count: number }) {
  const { t } = useTranslation("console");
  const Icon = COUNT_ICON[id];
  return (
    <li className="pc-rounds__count" data-state={id} data-zero={count === 0 ? "" : undefined}>
      <Icon size={14} aria-hidden="true" />
      <span className="pc-num">{t(`facility.meds.rounds.count.${id}`, { count })}</span>
    </li>
  );
}

/** The doses of one unit in one round: planned, then the four states by name, then what only sometimes applies. */
function RoundCellView({ cell }: { cell: RoundCell | null }) {
  const { t } = useTranslation("console");
  if (!cell || cell.counts.planned === 0) return <span className="pc-cell-muted">{t("facility.meds.rounds.noDose")}</span>;
  return (
    <ul className="pc-rounds__counts">
      <li className="pc-rounds__planned pc-num">{t("facility.meds.rounds.count.planned", { count: cell.counts.planned })}</li>
      {ROUND_MAIN_KEYS.map((id) => <Count key={id} id={id} count={cell.counts[id]} />)}
      {cell.counts.not_expected > 0 ? <Count id="not_expected" count={cell.counts.not_expected} /> : null}
      {cell.counts.postponed > 0 ? <Count id="postponed" count={cell.counts.postponed} /> : null}
      {cell.alertStatus ? (
        <li>
          <Tag tone={ALERT_TONE[cell.alertStatus]}><BellRing size={12} aria-hidden="true" /> {t(`facility.meds.rounds.alert.${cell.alertStatus}`)}</Tag>
        </li>
      ) : null}
    </ul>
  );
}

/** Units down, round times across. The answer holds numbers only, so no cell leads to a resident. */
export function RoundGrid({ status }: { status: RoundStatus }) {
  const { t } = useTranslation("console");
  const columns = roundColumns(status);
  return (
    <div className="pc-mar__scroll" role="region" tabIndex={0} aria-label={t("facility.meds.rounds.gridLabel")}>
      <table className="pc-rounds__table">
        <thead>
          <tr>
            <th scope="col">{t("facility.fields.unit")}</th>
            {columns.map((time) => <th key={roundKey(time)} scope="col" className="pc-num">{time === null ? t("facility.meds.rounds.afterLast") : t("facility.meds.rounds.roundAt", { time })}</th>)}
          </tr>
        </thead>
        <tbody>
          {status.units.map((unit) => (
            <tr key={unit.unitId}>
              <th scope="row">
                <span className="pc-cell-name">{unit.unitName || t("common.none")}</span>
                <span className="pc-caption pc-meds__sub pc-num">{t("facility.meds.rounds.residents", { count: unit.residents })}</span>
              </th>
              {columns.map((time) => <td key={roundKey(time)}><RoundCellView cell={cellOf(unit, time)} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
