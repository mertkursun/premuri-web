import { useState } from "react";
import type { SuggestText } from "../../hooks/useSuggestText";
import type { Item } from "../../lib/suggest/items";
import type { DayNote } from "../../lib/suggest/dayNotes";
import { DraftBlock } from "./DraftBlock";

interface Props {
  notes?: readonly DayNote[];
  days: readonly string[];
  items: readonly Item[];
  text: SuggestText;
  failed: Readonly<Record<string, string>>;
  shortRest: ReadonlySet<string>;
  detailOf: (item: Item) => string;
  onOpen: (item: Item) => void;
}

/** Narrow windows: a strip of seven days and that day's list, empty places first. */
export function DraftDays({ notes, days, items, text, failed, shortRest, detailOf, onOpen }: Props) {
  const emptyOf = (day: string) => items.filter((item) => item.day === day && item.kind === "empty").length;
  const [chosen, setChosen] = useState(() => days.find((day) => emptyOf(day) > 0) ?? days[0] ?? "");
  const day = days.includes(chosen) ? chosen : (days[0] ?? "");
  const list = items.filter((item) => item.day === day).sort((a, b) => Number(b.kind === "empty") - Number(a.kind === "empty") || a.start - b.start);
  const noteOf = (item: string) => notes?.find((note) => note.day === item);
  const labelOf = (item: string) => {
    const date = `${text.format.weekday(item)} ${text.format.day(item)}`;
    const label = emptyOf(item) > 0 ? text.t("draft.dayEmpty", { day: date, count: emptyOf(item) }) : date;
    return noteOf(item)?.isWarning ? `${label}, ${text.t("draft.dayWarning")}` : label;
  };
  return (
    <div className="pc-draft-days">
      <div className="pc-draft-strip" role="group" aria-label={text.t("draft.days")}>
        {days.map((item) => (
          <button key={item} type="button" aria-pressed={item === day} aria-label={labelOf(item)} onClick={() => setChosen(item)}>
            <span>{text.format.weekday(item)}</span>
            <span className="pc-num">{Number(item.slice(8))}</span>
            {emptyOf(item) > 0 ? <span className="pc-draft-strip__empty pc-num">● {emptyOf(item)}</span> : null}
            {noteOf(item)?.isWarning ? <span className="pc-suggest-warn" aria-hidden="true">!</span> : null}
          </button>
        ))}
      </div>
      {noteOf(day)?.lines.map((line) => (
        <p key={line.label} className="pc-caption pc-num">{line.label}: {line.value}{line.warning ? <span className="pc-suggest-warn"> {line.warning}</span> : null}</p>
      ))}
      {list.length === 0 ? <p className="pc-caption">{text.t("draft.noneHere")}</p> : (
        <ul>
          {list.map((item) => (
            <li key={item.id}>
              <DraftBlock item={item} detail={[text.target(item.targetId), detailOf(item)].filter((value, index, all) => value && all.indexOf(value) === index).join(" · ")} text={text} isFailed={item.slotId !== null && item.slotId in failed} isShortRest={shortRest.has(item.id)} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
