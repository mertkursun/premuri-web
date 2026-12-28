import type { Demand } from "./demand";
import { solve } from "./solver";
import type { Picks, RosterInputs, Shift, Slot } from "./types";

/** The draft in memory. `failed`: slot id to the message key of the server's refusal. */
export interface Plan {
  inputs: RosterInputs;
  slots: Slot[];
  recorded: Shift[];
  picks: Picks;
  failed: Readonly<Record<string, string>>;
}

export const createPlan = (inputs: RosterInputs, demand: Demand): Plan =>
  ({ inputs, slots: demand.slots, recorded: demand.recorded, picks: solve(inputs, demand.slots), failed: {} });

export const filledSlots = (plan: Plan): Slot[] => plan.slots.filter((slot) => plan.picks[slot.id]);
export const emptyCount = (plan: Plan): number => plan.slots.length - filledSlots(plan).length;

const without = (failed: Plan["failed"], id: string): Plan["failed"] => Object.fromEntries(Object.entries(failed).filter(([key]) => key !== id));

export const withPick = (plan: Plan, slotId: string, memberId: string | null): Plan =>
  ({ ...plan, picks: { ...plan.picks, [slotId]: memberId }, failed: without(plan.failed, slotId) });

/** A written slot becomes a recorded shift: it counts for the rules and is never sent again. */
export function withPublished(plan: Plan, slot: Slot): Plan {
  const memberId = plan.picks[slot.id] ?? null;
  const isHome = plan.inputs.mode === "home";
  const shift: Shift = { id: `new:${slot.id}`, memberId, patientId: isHome ? slot.targetId : null, unitId: isHome ? null : slot.targetId, start: slot.start, end: slot.end };
  return {
    ...plan,
    inputs: { ...plan.inputs, shifts: [...plan.inputs.shifts, shift] },
    slots: plan.slots.filter((item) => item.id !== slot.id),
    recorded: [...plan.recorded, shift],
    failed: without(plan.failed, slot.id),
  };
}

export const withFailure = (plan: Plan, slotId: string, messageKey: string): Plan => ({ ...plan, failed: { ...plan.failed, [slotId]: messageKey } });
