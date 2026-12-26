import { COUNT_STATUSES, type ControlledCount, type Place } from "../../types/facilityMeds";
import { isRow, num, oneOf, str, type Row } from "../call";

/** Small readers shared by the Faz B answers. Unknown fields are ignored; a field that does not fit is null. */
export const flag = (value: unknown): boolean => value === true;
export const whole = (value: unknown): number | null => {
  const found = num(value);
  return found !== null && Number.isInteger(found) ? found : null;
};
export const rowOf = (value: unknown): Row | null => (isRow(value) ? value : null);
export const place = (r: Row): Place => ({ unitId: str(r.unit_id), unitName: str(r.unit_name), roomName: str(r.room_name), bedLabel: str(r.bed_label) });
/** "HH:MM" from "HH:MM" or "HH:MM:SS"; anything else is dropped. */
export const clock = (value: unknown): string | null => {
  const text = str(value);
  return text && /^\d{2}:\d{2}(:\d{2})?$/.test(text) ? text.slice(0, 5) : null;
};

export function parseCount(value: unknown): ControlledCount | null {
  const r = rowOf(value);
  if (!r) return null;
  const countId = str(r.count_id);
  const counted = whole(r.counted);
  const expected = whole(r.expected);
  const status = oneOf(COUNT_STATUSES, r.status);
  const createdAt = str(r.created_at);
  if (!countId || counted === null || expected === null || !status || !createdAt) return null;
  return { countId, counted, expected, status, countedByName: str(r.counted_by_name), witnessName: str(r.witness_name), createdAt, decidedAt: str(r.decided_at) };
}
