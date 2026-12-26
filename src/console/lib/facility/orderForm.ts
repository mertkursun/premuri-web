import type { AdminMode, MedOrder, MedOrderRow, OrderInput, OrderRoute, Place } from "../../types/facilityMeds";
import { addDays } from "../format";
import { isDay } from "../schedule/week";
import { hasErrors, type FieldErrors } from "./forms";

/** The limits of `facility_order_save` and `facility_order_set_mode` (CARE-HOME-API §11.1), checked before anything is sent. */
export const ORDER_LIMITS = { prescriber: 120, indication: 200, intervalMin: 15, intervalMax: 2880, perDayMin: 1, perDayMax: 24, followupMin: 15, followupMax: 480, reviewMaxDays: 366 } as const;

export interface OrderDraft {
  prescriberName: string;
  orderedOn: string;
  route: OrderRoute | "";
  indication: string;
  startsOn: string;
  endsOn: string;
  isPrn: boolean;
  prnMinIntervalMin: string;
  prnMaxPerDay: string;
  prnFollowupAfterMin: string;
  isControlled: boolean;
  requiresWitness: boolean;
}

const text = (value: number | null): string => (value === null ? "" : String(value));
export const draftOf = (order: MedOrder | null): OrderDraft => ({
  prescriberName: order?.prescriberName ?? "", orderedOn: order?.orderedOn ?? "", route: order?.route ?? "", indication: order?.indication ?? "",
  startsOn: order?.startsOn ?? "", endsOn: order?.endsOn ?? "", isPrn: order?.isPrn ?? false,
  prnMinIntervalMin: text(order?.prnMinIntervalMin ?? null), prnMaxPerDay: text(order?.prnMaxPerDay ?? null), prnFollowupAfterMin: text(order?.prnFollowupAfterMin ?? null),
  isControlled: order?.isControlled ?? false, requiresWitness: order?.requiresWitness ?? false,
});

const dayError = (value: string): string | null => (value === "" || isDay(value) ? null : "date");
/** Empty, or a whole number in the range: "numberRange" | null. */
const optionalRange = (value: string, min: number, max: number): string | null => {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  return /^\d+$/.test(trimmed) && Number(trimmed) >= min && Number(trimmed) <= max ? null : "numberRange";
};
const count = (value: string): number | null => (value.trim() === "" ? null : Number(value.trim()));

/** Error keys under `console:facility.validation`, and the value to send when there is none. */
export function validateOrder(draft: OrderDraft): { errors: FieldErrors<OrderDraft>; value: OrderInput | null } {
  const errors: FieldErrors<OrderDraft> = {};
  if (draft.prescriberName.trim().length > ORDER_LIMITS.prescriber) errors.prescriberName = "tooLong";
  if (draft.indication.trim().length > ORDER_LIMITS.indication) errors.indication = "tooLong";
  (["orderedOn", "startsOn", "endsOn"] as const).forEach((key) => {
    const found = dayError(draft[key]);
    if (found) errors[key] = found;
  });
  if (!errors.startsOn && !errors.endsOn && draft.startsOn !== "" && draft.endsOn !== "" && draft.endsOn < draft.startsOn) errors.endsOn = "endBeforeStart";
  if (draft.isPrn) {
    const interval = optionalRange(draft.prnMinIntervalMin, ORDER_LIMITS.intervalMin, ORDER_LIMITS.intervalMax);
    const perDay = optionalRange(draft.prnMaxPerDay, ORDER_LIMITS.perDayMin, ORDER_LIMITS.perDayMax);
    const followup = optionalRange(draft.prnFollowupAfterMin, ORDER_LIMITS.followupMin, ORDER_LIMITS.followupMax);
    if (interval) errors.prnMinIntervalMin = interval;
    if (perDay) errors.prnMaxPerDay = perDay;
    if (followup) errors.prnFollowupAfterMin = followup;
  }
  if (hasErrors(errors)) return { errors, value: null };
  return {
    errors,
    value: {
      prescriberName: draft.prescriberName.trim() || null, orderedOn: draft.orderedOn || null, route: draft.route || null, indication: draft.indication.trim() || null,
      startsOn: draft.startsOn || null, endsOn: draft.endsOn || null, isPrn: draft.isPrn,
      /* The as-needed limits belong to an as-needed order only. */
      prnMinIntervalMin: draft.isPrn ? count(draft.prnMinIntervalMin) : null, prnMaxPerDay: draft.isPrn ? count(draft.prnMaxPerDay) : null, prnFollowupAfterMin: draft.isPrn ? count(draft.prnFollowupAfterMin) : null,
      isControlled: draft.isControlled,
      /* A controlled medication always needs a witness (the server writes it so too). */
      requiresWitness: draft.isControlled || draft.requiresWitness,
    },
  };
}

/** The day a self-administration is reviewed again: after today, at most 366 days ahead. "required" | "reviewRange" | null. */
export function reviewDayError(day: string, today: string): string | null {
  if (!isDay(day)) return "required";
  return day > today && day <= addDays(today, ORDER_LIMITS.reviewMaxDays) ? null : "reviewRange";
}

/** A controlled medication can never be left to the resident (`ORDER_SELF_NOT_ALLOWED`). */
export const allowedModes = (order: MedOrder): AdminMode[] => (order.isControlled ? ["reminded", "staff"] : ["self", "reminded", "staff"]);

/** "Verify" is offered to a second person with the order capability; never to who entered the order. */
export const canVerify = (row: MedOrderRow, canEditOrders: boolean): boolean => canEditOrders && row.order !== null && !row.order.isVerified && !row.order.isOwnEntry;

/** "1. Kat · 101 · A"; null for a resident without a bed. */
export const placeLabel = (place: Place): string | null => {
  const parts = [place.unitName, place.roomName, place.bedLabel].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(" · ") : null;
};
