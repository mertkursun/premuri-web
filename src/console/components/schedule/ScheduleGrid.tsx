import { Ban, Plus } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { useEdgeScroll } from "../../hooks/useEdgeScroll";
import type { CellRef, ShiftMove } from "../../hooks/useShiftMove";
import type { ShiftText } from "../../hooks/useShiftText";
import { isArrow, nextCell, nextItem, type GridItems } from "../../lib/schedule/gridNav";
import { blockInfo, cellKey, groupByCell, type ScheduleView } from "../../lib/schedule/week";
import type { OrgShift, OrgVisit } from "../../types/org";
import { RowHead } from "./RowHead";
import { ShiftBlock } from "./ShiftBlock";

export interface ScheduleRow { id: string; name: string; /** Takes no shifts: the group has no consent. */ isClosed: boolean; /** Only on record: no page to link to. */ isGone: boolean; total: string | null }

interface ScheduleGridProps {
  view: ScheduleView;
  rows: readonly ScheduleRow[];
  days: readonly string[];
  today: string;
  now: Date;
  timeZone: string;
  visits: readonly OrgVisit[];
  text: ShiftText;
  move: ShiftMove;
  onAdd: (cell: CellRef) => void;
  onOpen: (shift: OrgShift) => void;
}

const readCell = (element: Element | undefined | null): CellRef | null => {
  const cell = element?.closest<HTMLElement>("td[data-row]");
  return cell?.dataset.row && cell.dataset.day ? { row: cell.dataset.row, day: cell.dataset.day } : null;
};
/** The grid cell under the pointer, looking through the dragged block that lies on top. */
const cellAt = (x: number, y: number): CellRef | null => readCell(document.elementsFromPoint(x, y).find((element) => element.matches("td[data-row]")));

/** One week as a real table with one tab stop: arrows travel between the buttons, M lifts a block (DESIGN-CONSOLE §8.11, §13.11). */
export function ScheduleGrid({ view, rows, days, today, now, timeZone, visits, text, move, onAdd, onOpen }: ScheduleGridProps) {
  const { t } = useTranslation("console");
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string | null>(null);
  const returnTo = useRef<string | null>(null);
  const onPoint = useEdgeScroll(scroller);
  const cells = groupByCell(move.shifts, view, timeZone);
  const shiftsIn = (row: string, day: string) => cells.get(cellKey(row, day)) ?? [];
  const canAdd = (row: ScheduleRow, day: string) => !row.isClosed && day >= today;
  const grid: GridItems = rows.map((row) => days.map((day) => [...shiftsIn(row.id, day).map((shift) => `s:${shift.id}`), ...(canAdd(row, day) ? [`a:${cellKey(row.id, day)}`] : [])]));
  const items = grid.flat(2);
  const tabStop = active !== null && items.includes(active) ? active : (items[0] ?? null);
  const { moving } = move;

  const focusItem = (key: string | null) => {
    if (key) scroller.current?.querySelector<HTMLElement>(`[data-grid-item="${CSS.escape(key)}"]`)?.focus();
  };
  /* A dropped block is a new element in its new cell: keyboard focus follows it. */
  useEffect(() => {
    if (returnTo.current === null || moving) return;
    const key = returnTo.current;
    returnTo.current = null;
    focusItem(key);
  });
  /* Escape also ends a pointer drag; the block then goes back to its place. */
  const { cancel } = move;
  const isDragging = moving?.by === "pointer";
  useEffect(() => {
    if (!isDragging) return undefined;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") cancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isDragging, cancel]);

  const travel = (event: KeyboardEvent<HTMLElement>, key: string) => {
    if (!isArrow(event.key) || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    focusItem(nextItem(grid, key, event.key));
  };
  const onBlockKey = (event: KeyboardEvent<HTMLElement>, shift: OrgShift) => {
    const isHeld = moving?.by === "keyboard" && moving.shift.id === shift.id;
    if (!isHeld) {
      if (event.key.toLowerCase() === "m" && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        move.start(shift, "keyboard");
      } else travel(event, `s:${shift.id}`);
      return;
    }
    if (event.key === "Tab") move.cancel();
    if (event.key !== "Enter" && event.key !== "Escape" && event.key !== " " && !isArrow(event.key)) return;
    event.preventDefault();
    if (event.key === "Escape") move.cancel();
    else if (isArrow(event.key)) move.aim(nextCell(rows.map((row) => row.id), days, moving.target ?? { row: "", day: "" }, event.key));
    else {
      returnTo.current = `s:${shift.id}`;
      if (!move.drop(shift, moving.target)) returnTo.current = null;
    }
  };
  const rowName = (id: string) => rows.find((row) => row.id === id)?.name ?? "";
  const announcement = !moving?.target
    ? ""
    : `${t("schedule.target", { day: text.labels.long(moving.target.day), row: rowName(moving.target.row) })} ${moving.refusal ? t(`schedule.refuse.${moving.refusal}`) : moving.by === "keyboard" ? t("schedule.targetOk") : ""}`;

  return (
    <>
      <motion.div className="pc-week-scroll" ref={scroller} layoutScroll onFocus={(event) => setActive((event.target as HTMLElement).dataset.gridItem ?? active)}>
        <table className="pc-week" aria-describedby="schedule-keys">
          <caption className="pc-sr">{t(view === "patient" ? "schedule.captionPatient" : "schedule.captionCarer", { range: text.labels.range(days[0] ?? today, days[days.length - 1] ?? today) })}</caption>
          <thead>
            <tr>
              <th scope="col">{t(view === "patient" ? "schedule.patient" : "schedule.carer")}</th>
              {days.map((day) => (
                <th key={day} scope="col" className="pc-num" data-today={day === today || undefined} aria-current={day === today ? "date" : undefined}>
                  {text.labels.column(day)}
                  {day === today ? <span className="pc-week__today">{t("schedule.today")}</span> : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <RowHead row={row} view={view} />
                {row.isClosed && days.every((day) => shiftsIn(row.id, day).length === 0) ? (
                  <td className="pc-week__closed" colSpan={days.length}>
                    {t("schedule.noConsent")}
                  </td>
                ) : (
                  days.map((day) => {
                    const isTarget = moving?.target?.row === row.id && moving.target.day === day;
                    return (
                      <td key={day} data-row={row.id} data-day={day} data-today={day === today || undefined} data-drop={isTarget ? (moving?.refusal ? "no" : "yes") : undefined}>
                        <div className="pc-week__cell">
                          {shiftsIn(row.id, day).map((shift) => {
                            const info = blockInfo(shift, visits, now);
                            const name = view === "patient" ? text.caregiverOf(shift) : text.patientOf(shift);
                            const hours = text.hours(shift);
                            const flags = [t(`schedule.state.${info.state}`), info.isCorrected ? t("visit.corrected") : "", info.isOffline ? t("visit.offline") : ""].filter(Boolean).join(", ");
                            return (
                              <ShiftBlock
                                key={shift.id}
                                shift={shift}
                                info={info}
                                hours={hours}
                                name={name}
                                label={t("schedule.blockLabel", { name, hours, state: flags })}
                                itemKey={`s:${shift.id}`}
                                isTabStop={tabStop === `s:${shift.id}`}
                                place={cellKey(row.id, day)}
                                move={move}
                                cellAt={cellAt}
                                onPoint={onPoint}
                                onOpen={() => onOpen(shift)}
                                onMoveKey={(event) => onBlockKey(event, shift)}
                              />
                            );
                          })}
                          {isTarget && moving?.refusal ? (
                            <p className="pc-week__refuse">
                              <Ban size={14} aria-hidden="true" />
                              {t(`schedule.refuse.${moving.refusal}`)}
                            </p>
                          ) : null}
                          {canAdd(row, day) ? (
                            <button
                              type="button"
                              className="pc-week__add"
                              data-grid-item={`a:${cellKey(row.id, day)}`}
                              tabIndex={tabStop === `a:${cellKey(row.id, day)}` ? 0 : -1}
                              aria-label={t("schedule.addAt", { day: text.labels.long(day), row: row.name })}
                              onClick={() => onAdd({ row: row.id, day })}
                              onKeyDown={(event) => travel(event, `a:${cellKey(row.id, day)}`)}
                            >
                              <Plus size={16} aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    );
                  })
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </motion.div>
      <p className="pc-sr" aria-live="polite">
        {announcement}
      </p>
    </>
  );
}
