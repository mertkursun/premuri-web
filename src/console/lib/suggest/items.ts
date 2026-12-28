import { localDay } from "../format";
import type { Plan } from "./plan";

/** One block of the draft view. */
export interface Item { id: string; kind: "draft" | "recorded" | "empty"; day: string; start: number; end: number; memberId: string | null; targetId: string; slotId: string | null }
export type Shown = "all" | "empty" | "recorded";
export type RowsBy = "patient" | "carer";
export interface Row { id: string; name: string }
export const EMPTY_ROW = "empty";

export function itemsOf(plan: Plan): Item[] {
  const { mode, timeZone } = plan.inputs;
  const slots = plan.slots.map((slot): Item => {
    const memberId = plan.picks[slot.id] ?? null;
    return { id: slot.id, kind: memberId ? "draft" : "empty", day: slot.day, start: slot.start, end: slot.end, memberId, targetId: slot.targetId, slotId: slot.id };
  });
  const recorded = plan.recorded.map((shift): Item => ({
    id: shift.id, kind: "recorded", day: localDay(new Date(shift.start), timeZone), start: shift.start, end: shift.end,
    memberId: shift.memberId, targetId: (mode === "home" ? shift.patientId : shift.unitId) ?? "", slotId: null,
  }));
  return [...slots, ...recorded].sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
}

export const shownItems = (items: readonly Item[], shown: Shown): Item[] =>
  items.filter((item) => shown === "all" || item.kind === shown);

/** The row an item stands in. A unit roster is person by person; empty places have a row of their own on top. */
export const rowOfItem = (item: Item, by: RowsBy): string =>
  by === "patient" ? item.targetId : item.kind === "empty" ? EMPTY_ROW : (item.memberId ?? "gone");

export function rowsOf(items: readonly Item[], by: RowsBy, nameOf: (id: string) => string, emptyName: string, goneName: string): Row[] {
  const ids = [...new Set(items.map((item) => rowOfItem(item, by)))];
  const rows = ids.filter((id) => id !== EMPTY_ROW).map((id) => ({ id, name: id === "gone" ? goneName : nameOf(id) })).sort((a, b) => a.name.localeCompare(b.name, "tr"));
  return ids.includes(EMPTY_ROW) ? [{ id: EMPTY_ROW, name: emptyName }, ...rows] : rows;
}
