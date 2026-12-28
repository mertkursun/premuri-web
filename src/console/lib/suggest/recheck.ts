import { coveredSlots, shiftsOfTargets } from "./demand";
import type { Plan } from "./plan";
import { blockOf, flaggedRest, spanOfShift, type Span } from "./rules";
import { busyOf } from "./solver";
import type { BlockCode, RosterInputs, Shift, Slot } from "./types";

/** `shortRest` keeps the pick (home visits allow it); every other code takes the person or the place out. */
export type ChangeCode = "started" | "covered" | "gone" | "shortRest" | BlockCode;
export interface Change { code: ChangeCode; slot: Slot; memberId: string }
export interface Rechecked { plan: Plan; changes: Change[] }

const keyOf = (shift: Shift): string => `${shift.memberId}|${shift.patientId}|${shift.unitId}|${shift.start}|${shift.end}`;

/** Shifts recorded since the draft was built. Matched by content: what this draft wrote has a new id on the server. */
function addedSince(before: readonly Shift[], now: readonly Shift[]): Shift[] {
  const known = new Map<string, number>();
  before.forEach((shift) => known.set(keyOf(shift), (known.get(keyOf(shift)) ?? 0) + 1));
  return now.filter((shift) => {
    const left = known.get(keyOf(shift)) ?? 0;
    known.set(keyOf(shift), left - 1);
    return left <= 0;
  });
}

const restOf = (plan: Plan, slot: Slot, memberId: string): number | null =>
  flaggedRest(plan.inputs, busyOf(plan.inputs, plan.slots, plan.picks, slot.id).get(memberId) ?? [], slot);

/** Every pick again, against what the server holds right now. */
export function recheck(plan: Plan, fresh: RosterInputs, now: number): Rechecked {
  const picked = plan.slots.filter((slot) => plan.picks[slot.id]);
  const covered = coveredSlots(fresh.mode, picked, addedSince(plan.inputs.shifts, fresh.shifts));
  const targets = new Set((fresh.mode === "home" ? fresh.patients : fresh.units).map((item) => item.id));
  const busy = new Map<string, Span[]>(fresh.staff.map((member) => [member.memberId, []]));
  fresh.shifts.forEach((shift) => { if (shift.memberId) busy.get(shift.memberId)?.push(spanOfShift(shift)); });
  const changes: Change[] = [];
  const removed = new Set<string>();
  const picks: Record<string, string | null> = { ...plan.picks };
  picked.forEach((slot) => {
    const memberId = plan.picks[slot.id] ?? "";
    const dropped = slot.start <= now ? "started" : !targets.has(slot.targetId) ? "gone" : covered.has(slot.id) ? "covered" : null;
    if (dropped) {
      removed.add(slot.id);
      changes.push({ code: dropped, slot, memberId });
      return;
    }
    const member = fresh.staff.find((item) => item.memberId === memberId);
    const own = busy.get(memberId) ?? [];
    const block = member ? blockOf(fresh, member, own, slot) : null;
    if (!member || block) {
      picks[slot.id] = null;
      changes.push({ code: block?.code ?? "notAssigned", slot, memberId });
      return;
    }
    busy.set(memberId, [...own, { start: slot.start, end: slot.end, patientId: fresh.mode === "home" ? slot.targetId : null, unitId: fresh.mode === "home" ? null : slot.targetId }]);
  });
  const slots = plan.slots.filter((slot) => !removed.has(slot.id) && slot.start > now);
  const ids = new Set([...plan.slots.map((slot) => slot.targetId), ...plan.recorded.flatMap((shift) => (fresh.mode === "home" ? shift.patientId : shift.unitId) ?? [])]);
  const next: Plan = { ...plan, inputs: fresh, slots, picks, recorded: shiftsOfTargets(fresh, ids) };
  /* Short rest that was not there when the person last looked. */
  slots.forEach((slot) => {
    const memberId = picks[slot.id];
    if (memberId && restOf(next, slot, memberId) !== null && restOf(plan, slot, memberId) === null) changes.push({ code: "shortRest", slot, memberId });
  });
  return { plan: next, changes };
}
