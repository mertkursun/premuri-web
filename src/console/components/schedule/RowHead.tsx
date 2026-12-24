import { useTranslation } from "react-i18next";
import type { ScheduleView } from "../../lib/schedule/week";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import { Avatar } from "../ui/Avatar";
import type { ScheduleRow } from "./ScheduleGrid";

/** Patient name with a link to the group, or caregiver with the week's hours. */
export function RowHead({ row, view }: { row: ScheduleRow; view: ScheduleView }) {
  const { t } = useTranslation("console");
  if (view === "patient") {
    return (
      <th scope="row">
        {row.isGone ? <span className="pc-week__who"><strong>{row.name}</strong></span> : <ConsoleLink className="pc-row-link" to={`${PATHS.patients}/${row.id}`}>{row.name}</ConsoleLink>}
      </th>
    );
  }
  return (
    <th scope="row">
      <span className="pc-person">
        <Avatar id={row.id} name={row.name} isGone={row.isGone} />
        <span className="pc-week__who">
          <strong>{row.name}</strong>
          <span className="pc-cell-sub pc-num">{row.total === null ? t("schedule.noHours") : t("schedule.weekTotal", { duration: row.total })}</span>
        </span>
      </span>
    </th>
  );
}
