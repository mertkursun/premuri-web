import { BOOK_KINDS, ORDER_STATUSES, type BookEntry, type BookHead, type ControlledBookPage, type ControlledMed, type ControlledMedList } from "../../types/facilityMeds";
import { list, oneOf, str, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { runFacilityMed } from "./call";
import { flag, parseCount, place, rowOf, whole } from "./medParse";

/**
 * The controlled register (CARE-HOME-API §11.4, §11.11). Read only: entries and counts are written by staff on duty,
 * in the app. Each call writes one audit row.
 */
export const BOOK_PAGE_SIZE = 100;

export function parseControlledMed(r: Row): ControlledMed | null {
  const medicationId = str(r.medication_id);
  const residentName = str(r.resident_name);
  const name = str(r.name);
  if (!medicationId || !residentName || !name) return null;
  return {
    medicationId, residentName, name, dosage: str(r.dosage), isArchived: flag(r.is_archived), isControlled: flag(r.is_controlled), orderStatus: oneOf(ORDER_STATUSES, r.order_status),
    currentQuantity: whole(r.current_quantity), balance: whole(r.balance), lastEntryAt: str(r.last_entry_at), entries: whole(r.entries) ?? 0, unwitnessedEntries: whole(r.unwitnessed_entries) ?? 0,
    isStockDifferent: flag(r.is_stock_different), hasPendingCount: flag(r.has_pending_count), lastCount: parseCount(r.last_count), ...place(r),
  };
}

export function parseControlledMeds(data: unknown): ControlledMedList | null {
  const r = rowOf(data);
  return r && Array.isArray(r.items) ? { isTruncated: flag(r.is_truncated), items: list(r.items, parseControlledMed) } : null;
}

export const fetchControlledMeds = (facilityId: string, unitId: string | null): Promise<OrgResult<ControlledMedList>> =>
  runFacilityMed(() => getSupabase().rpc("org_facility_controlled_meds", { p_facility_id: facilityId, p_unit_id: unitId }), parseControlledMeds);

export function parseBookEntry(r: Row): BookEntry | null {
  const id = whole(r.id);
  const kind = oneOf(BOOK_KINDS, r.kind);
  const quantity = whole(r.quantity);
  const balanceAfter = whole(r.balance_after);
  const occurredAt = str(r.occurred_at);
  if (id === null || !kind || quantity === null || balanceAfter === null || !occurredAt) return null;
  return { id, kind, quantity, balanceAfter, actorName: str(r.actor_name), witnessName: str(r.witness_name), isUnwitnessed: flag(r.is_unwitnessed), occurredAt };
}

function parseHead(value: unknown): BookHead | null {
  const r = rowOf(value);
  const medicationId = str(r?.medication_id);
  const name = str(r?.name);
  const residentName = str(r?.resident_name);
  if (!r || !medicationId || !name || !residentName) return null;
  return { medicationId, name, dosage: str(r.dosage), residentName, isControlled: flag(r.is_controlled), currentQuantity: whole(r.current_quantity), balance: whole(r.balance) };
}

/** A book with a line the console cannot read is refused whole: a register is never shown with a gap. */
export function parseBookPage(data: unknown): ControlledBookPage | null {
  const r = rowOf(data);
  const medication = parseHead(r?.medication);
  if (!r || !medication || !Array.isArray(r.entries)) return null;
  const entries = list(r.entries, parseBookEntry);
  if (entries.length !== r.entries.length) return null;
  return { medication, entries, nextBeforeId: whole(r.next_before_id), counts: list(r.counts, (row) => parseCount(row)) };
}

/** One page of a medication's book, newest first; `beforeId` is the `nextBeforeId` of the page before. */
export const fetchControlledBook = (medicationId: string, beforeId: number | null): Promise<OrgResult<ControlledBookPage>> =>
  runFacilityMed(() => getSupabase().rpc("org_facility_controlled_book", { p_medication_id: medicationId, p_before_id: beforeId, p_limit: BOOK_PAGE_SIZE }), parseBookPage);
