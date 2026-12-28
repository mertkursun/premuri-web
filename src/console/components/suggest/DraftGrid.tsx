import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { SuggestText } from "../../hooks/useSuggestText";
import { isArrow, nextItem } from "../../lib/schedule/gridNav";
import { rowOfItem, type Item, type Row, type RowsBy } from "../../lib/suggest/items";
import { DraftBlock } from "./DraftBlock";

interface Props {
  rows: readonly Row[];
  days: readonly string[];
  items: readonly Item[];
  by: RowsBy;
  head: string;
  text: SuggestText;
  failed: Readonly<Record<string, string>>;
  shortRest: ReadonlySet<string>;
  detailOf: (item: Item) => string;
  onOpen: (item: Item) => void;
  /** Extra rows under the people: the ratio and the health staff of a unit. */
  footer?: ReactNode;
}

/** The week of the draft. One tab stop; the arrows move between the blocks that can be opened. */
export function DraftGrid({ rows, days, items, by, head, text, failed, shortRest, detailOf, onOpen, footer }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const cell = (row: string, day: string) => items.filter((item) => item.day === day && rowOfItem(item, by) === row);
  const grid = rows.map((row) => days.map((day) => cell(row.id, day).filter((item) => item.kind !== "recorded").map((item) => item.id)));
  const [active, setActive] = useState<string | null>(null);
  const all = grid.flat(2);
  const current = active && all.includes(active) ? active : all[0];
  const travel = (event: KeyboardEvent<HTMLElement>, id: string) => {
    if (!isArrow(event.key)) return;
    event.preventDefault();
    const next = nextItem(grid, id, event.key);
    if (next) scroller.current?.querySelector<HTMLElement>(`[data-grid-item="${CSS.escape(next)}"]`)?.focus();
  };
  return (
    <div className="pc-week-scroll" ref={scroller} onFocus={(event) => setActive((event.target as HTMLElement).dataset.gridItem ?? active)}>
      <p className="pc-sr" id="draft-keys">{text.t("draft.keys")}</p>
      <table className="pc-week pc-week--draft" aria-describedby="draft-keys">
        <caption className="pc-sr">{text.t("draft.caption", { range: text.range })}</caption>
        <thead>
          <tr>
            <th scope="col">{head}</th>
            {days.map((day) => <th key={day} scope="col" className="pc-num">{text.format.weekday(day)} {text.format.day(day)}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row">{row.name}</th>
              {days.map((day) => (
                <td key={day}>
                  <div className="pc-week__cell">
                    {cell(row.id, day).map((item) => (
                      <DraftBlock key={item.id} item={item} detail={detailOf(item)} text={text} isFailed={item.slotId !== null && item.slotId in failed} isShortRest={shortRest.has(item.id)} tabIndex={item.id === current ? 0 : -1} onOpen={onOpen} onKeyDown={(event) => travel(event, item.id)} />
                    ))}
                  </div>
                </td>
              ))}
            </tr>
          ))}
          {footer}
        </tbody>
      </table>
    </div>
  );
}
