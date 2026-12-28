import type { SuggestText } from "../../hooks/useSuggestText";
import { localTime } from "../../lib/schedule/zoned";
import type { Change } from "../../lib/suggest/recheck";

/** What differed when the facts were read again before publishing. Nothing has been written. */
export function ChangeList({ changes, text }: { changes: readonly Change[]; text: SuggestText }) {
  return (
    <div className="pc-slot__failed" role="alert">
      <p>{text.t("publish.changed")}</p>
      <ul>
        {changes.map(({ code, slot, memberId }) => (
          <li key={`${slot.id}|${code}`} className="pc-num">
            {`${text.format.weekday(slot.day)} ${text.format.day(slot.day)} ${localTime(new Date(slot.start), text.timeZone)} · ${text.target(slot.targetId)} · ${text.member(memberId)}: ${text.t(`publish.change.${code}`)}`}
          </li>
        ))}
      </ul>
    </div>
  );
}
