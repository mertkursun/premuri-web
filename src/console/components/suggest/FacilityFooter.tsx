import { draftDays, type UnitDraft } from "../../lib/suggest/dayNotes";

/** The unit grid's two bottom rows, with the draft counted in. A day without health staff warns, it does not block. */
export function FacilityFooter(props: UnitDraft) {
  const { text } = props;
  const summary = draftDays(props);
  return (
    <>
      <tr className="pc-week__summary">
        <th scope="row">{text.t("draft.residentsPer")}</th>
        {summary.map((day) => <td key={day.day} className="pc-num">{day.ratio ?? "–"}{day.overRatio ? <span className="pc-suggest-warn">{text.t("draft.over")}</span> : null}</td>)}
      </tr>
      <tr className="pc-week__summary">
        <th scope="row">{text.t("draft.health")}</th>
        {summary.map((day) => <td key={day.day}>{day.hasHealthStaff ? text.t("draft.yes") : <span className="pc-suggest-warn">{text.t("draft.none")}</span>}</td>)}
      </tr>
    </>
  );
}
