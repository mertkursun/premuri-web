import { ADMIN_MODES, CALLER_ROLES, ORDER_ROUTES, ORDER_STATUSES, type AdminMode, type MedOrder, type MedOrderRow, type MedOrdersPage, type OrderFilter, type OrderInput, type OrderStatus } from "../../types/facilityMeds";
import { isRow, list, oneOf, str, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { anything, runFacilityMed } from "./call";
import { clock, flag, place, rowOf, whole } from "./medParse";

/** Medication orders (CARE-HOME-API §11.1, §11.11). The list writes one audit row per call: never on a timer. */
export const ORDERS_PAGE_SIZE = 50;

export function parseOrder(value: unknown): MedOrder | null {
  const r = rowOf(value);
  if (!r) return null;
  const status = oneOf(ORDER_STATUSES, r.status);
  const adminMode = oneOf(ADMIN_MODES, r.admin_mode);
  if (!status || !adminMode) return null;
  return {
    status, adminMode, selfReviewDueOn: str(r.self_review_due_on), prescriberName: str(r.prescriber_name), orderedOn: str(r.ordered_on),
    route: oneOf(ORDER_ROUTES, r.route), indication: str(r.indication), startsOn: str(r.starts_on), endsOn: str(r.ends_on),
    isPrn: flag(r.is_prn), prnMinIntervalMin: whole(r.prn_min_interval_min), prnMaxPerDay: whole(r.prn_max_per_day), prnFollowupAfterMin: whole(r.prn_followup_after_min),
    isControlled: flag(r.is_controlled), requiresWitness: flag(r.requires_witness), isVerified: flag(r.is_verified),
    enteredByName: str(r.entered_by_name), enteredAt: str(r.entered_at), verifiedByName: str(r.verified_by_name), verifiedAt: str(r.verified_at), isOwnEntry: flag(r.is_own_entry),
  };
}

const timesOf = (schedule: unknown): string[] => {
  const times = isRow(schedule) ? schedule.times : null;
  return Array.isArray(times) ? times.flatMap((time) => clock(time) ?? []) : [];
};

export function parseOrderRow(r: Row): MedOrderRow | null {
  const medicationId = str(r.medication_id);
  const orgPatientId = str(r.org_patient_id);
  const residentName = str(r.resident_name);
  const name = str(r.name);
  if (!medicationId || !orgPatientId || !residentName || !name) return null;
  /* An order the console cannot read is not "no order": the row is refused. */
  const order = r.order === null || r.order === undefined ? null : parseOrder(r.order);
  if (r.order !== null && r.order !== undefined && !order) return null;
  return { medicationId, orgPatientId, residentName, name, dosage: str(r.dosage), times: timesOf(r.schedule), order, ...place(r) };
}

export function parseOrdersPage(data: unknown): MedOrdersPage | null {
  const r = rowOf(data);
  const caller = rowOf(r?.caller);
  const total = whole(r?.total);
  if (!r || !caller || total === null || !Array.isArray(r.items) || !oneOf(CALLER_ROLES, caller.role)) return null;
  return { total, limit: whole(r.limit) ?? ORDERS_PAGE_SIZE, offset: whole(r.offset) ?? 0, canEditOrders: flag(caller.can_edit_orders), items: list(r.items, parseOrderRow) };
}

export interface OrdersQuery { unitId: string | null; orgPatientId: string | null; filter: OrderFilter; offset: number }

export const fetchMedOrders = (facilityId: string, query: OrdersQuery): Promise<OrgResult<MedOrdersPage>> =>
  runFacilityMed(
    () => getSupabase().rpc("org_facility_med_orders", { p_facility_id: facilityId, p_unit_id: query.unitId, p_org_patient_id: query.orgPatientId, p_filter: query.filter, p_limit: ORDERS_PAGE_SIZE, p_offset: query.offset }),
    parseOrdersPage,
  );

/** The whole order is replaced, and every save clears the verification (a second person verifies again). */
export const saveOrder = (medicationId: string, input: OrderInput): Promise<OrgResult<true>> =>
  runFacilityMed(
    () =>
      getSupabase().rpc("facility_order_save", {
        p_medication_id: medicationId,
        p_order: {
          prescriber_name: input.prescriberName, ordered_on: input.orderedOn, route: input.route, indication: input.indication, starts_on: input.startsOn, ends_on: input.endsOn,
          is_prn: input.isPrn, prn_min_interval_min: input.prnMinIntervalMin, prn_max_per_day: input.prnMaxPerDay, prn_followup_after_min: input.prnFollowupAfterMin,
          is_controlled: input.isControlled, requires_witness: input.requiresWitness,
        },
      }),
    anything,
  );

export const verifyOrder = (medicationId: string): Promise<OrgResult<true>> => runFacilityMed(() => getSupabase().rpc("facility_order_verify", { p_medication_id: medicationId }), anything);

export const setOrderStatus = (medicationId: string, status: OrderStatus): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("facility_order_set_status", { p_medication_id: medicationId, p_status: status }), anything);

/** `self` needs the day the self-administration is reviewed again; the other modes send none. */
export const setOrderMode = (medicationId: string, mode: AdminMode, reviewDueOn: string | null): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("facility_order_set_mode", { p_medication_id: medicationId, p_mode: mode, p_self_review_due_on: mode === "self" ? reviewDueOn : null }), anything);
