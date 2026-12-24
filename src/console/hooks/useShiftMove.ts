import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { localDay } from "../lib/format";
import { moveShift, refuseDrop, rowOf, type DropRefusal, type ScheduleView } from "../lib/schedule/week";
import { updateShift } from "../services/shifts";
import { isLiveShift, type LiveShift, type OrgShift, type ShiftInput } from "../types/org";
import { showFlash } from "./flash";
import { keys } from "./queryKeys";
import { useOrgScope } from "./useOrgScope";
import type { ScheduleData } from "./useSchedule";
import type { ShiftText } from "./useShiftText";

export interface CellRef { row: string; day: string }
export interface Moving { shift: LiveShift; by: "pointer" | "keyboard"; target: CellRef | null; refusal: DropRefusal | null }
export interface MoveFailure { shiftId: string; text: string }

const sameInput = (shift: LiveShift, input: ShiftInput) =>
  shift.groupId === input.groupId && shift.caregiverUserId === input.caregiverUserId && Date.parse(shift.startsAt) === Date.parse(input.startsAt) && Date.parse(shift.endsAt) === Date.parse(input.endsAt);

/** Moving a block by pointer or keyboard (§13.11): target, refusal, optimistic place, server answer, undo. */
export function useShiftMove(data: ScheduleData | null, view: ScheduleView, today: string, text: ShiftText) {
  const { t } = useTranslation("console");
  const client = useQueryClient();
  const { orgId, timeZone } = useOrgScope();
  const [moving, setMoving] = useState<Moving | null>(null);
  const [pending, setPending] = useState<{ shiftId: string; input: ShiftInput } | null>(null);
  const [failure, setFailure] = useState<MoveFailure | null>(null);

  const refusalOf = (shift: LiveShift, target: CellRef): DropRefusal | null => (data ? refuseDrop(moveShift(shift, target, view, timeZone), target.day, { today, openGroups: data.openGroups, assignments: data.assignments }) : null);
  const start = (shift: OrgShift, by: Moving["by"]) => {
    /* Only on record: the server would refuse it, and its cell must not take part in planning. */
    if (!isLiveShift(shift)) return;
    setFailure(null);
    setMoving({ shift, by, target: by === "keyboard" ? { row: rowOf(shift, view), day: localDay(new Date(shift.startsAt), timeZone) } : null, refusal: null });
  };
  const aim = (target: CellRef | null) => setMoving((current) => (current ? { ...current, target, refusal: target ? refusalOf(current.shift, target) : null } : null));
  const cancel = useCallback(() => setMoving(null), []);

  const save = async (shift: LiveShift, input: ShiftInput, canUndo: boolean): Promise<void> => {
    setPending({ shiftId: shift.id, input });
    setFailure(null);
    const result = await updateShift(orgId, shift.id, input);
    /* The optimistic place stays until the fresh rows are in, so the block never jumps back and forth. */
    await client.invalidateQueries({ queryKey: keys.allShifts(orgId) });
    setPending(null);
    if (!result.ok) {
      setFailure({ shiftId: shift.id, text: text.failure(result.error, input, shift.id) });
      return;
    }
    const moved = t("schedule.moved", { caregiver: text.caregiver(input.caregiverUserId), day: text.labels.long(text.dayOf(input)), hours: text.hours(input) });
    const back: ShiftInput = { groupId: shift.groupId, caregiverUserId: shift.caregiverUserId, startsAt: shift.startsAt, endsAt: shift.endsAt, note: shift.note };
    showFlash(canUndo ? moved : t("schedule.undone"), canUndo ? { label: t("schedule.undo"), onAction: () => void save({ ...shift, ...input }, back, false) } : null);
  };

  /** Returns false when the target refuses the shift: a keyboard move then stays open. */
  const drop = (shift: OrgShift, target: CellRef | null): boolean => {
    if (!isLiveShift(shift)) return true;
    if (target && refusalOf(shift, target)) return false;
    setMoving(null);
    const input = target ? moveShift(shift, target, view, timeZone) : null;
    if (input && !sameInput(shift, input)) void save(shift, input, true);
    return true;
  };

  const shifts = (data?.shifts ?? []).map((shift) => (pending?.shiftId === shift.id ? { ...shift, ...pending.input } : shift));
  return { shifts, moving, failure, pendingId: pending?.shiftId ?? null, start, aim, drop, cancel, dismissFailure: () => setFailure(null) };
}
export type ShiftMove = ReturnType<typeof useShiftMove>;
