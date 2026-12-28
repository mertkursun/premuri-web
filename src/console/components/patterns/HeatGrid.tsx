import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../hooks/useOrgScope";
import { SUGGEST_NS } from "../../i18n/ns";
import { addDays } from "../../lib/format";
import { HOURS, slotRange, two } from "../../services/patterns";

/** Any Monday: only its weekday names are read. */
const A_MONDAY = "2026-01-05";
/** Day by time of day. Tones are the count itself (1, 2, 3 and more); the number is always written. */
export function HeatGrid({ grid }: { grid: readonly number[][] }) {
  const { t } = useTranslation(SUGGEST_NS);
  const { format } = useOrgScope();
  return (
    <table className="pc-pattern-time">
      <caption>{t("patterns.byTime")}</caption>
      <thead>
        <tr>
          <td />
          {grid[0]?.map((_, slot) => <th key={slot} scope="col" className="pc-num"><span aria-hidden="true">{two(slot * HOURS)}</span><span className="pc-sr">{slotRange(slot)}</span></th>)}
        </tr>
      </thead>
      <tbody>
        {grid.map((day, index) => (
          <tr key={index}>
            <th scope="row">{format.weekday(addDays(A_MONDAY, index))}</th>
            {day.map((count, slot) => (
              <td key={slot} className="pc-num" data-level={Math.min(count, 3)}>
                {count === 0 ? <><span aria-hidden="true">·</span><span className="pc-sr">0</span></> : count}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
