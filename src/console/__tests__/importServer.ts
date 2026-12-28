import type { createFake } from "./fakeSupabase";
import { DbError } from "./fakeSupabase";
import { facilityRow, residentRow, seedFacility } from "./facilityRows";
import { minutesAgo, patientRow } from "./rows";

type Fake = ReturnType<typeof createFake>;
type Row = Record<string, unknown>;
interface Sent { row: number; decision: string; values: Record<string, string> }
export type Shape = "home" | "care" | "nursing" | "mixed";
export interface ImportServerOptions {
  isOpen?: boolean;
  isDemo?: boolean;
  blockedBy?: string | null;
  licensed?: number;
  dailyLeft?: number;
  open?: Row[];
  recent?: Row[];
  /** Answers instead of the usual reply of `org_import_apply` (count of calls so far): throw to refuse. */
  onApply?: (call: number) => void | Promise<void>;
  /** Codes for single rows of the check, by row number. */
  checkRow?: (row: Sent) => Row | null;
  applyRow?: (row: Sent, kind: string) => Row | null;
}

export const recordRow = (over: Row = {}): Row => ({ import_id: "i-old", kind: "residents", facility_id: "f1", status: "finished", batch_key: "b-old", fingerprint: "x", row_total: 54, done_rows: 53, error_rows: 1, created_at: minutesAgo(3000), created_by_name: "Deniz Akın", finished_at: minutesAgo(2990), undo_until: minutesAgo(-7000), ...over });

/** An organisation of one of the four kinds. */
export function seedShape(fake: Fake, shape: Shape): void {
  seedFacility(fake, shape === "home" ? null : "2026-12-01T00:00:00Z");
  const { tables, rpcs } = fake.state;
  if (shape === "home") tables.org_facilities = [];
  else {
    tables.org_facilities = [facilityRow({ name: shape === "nursing" ? "Çınar Huzurevi" : shape === "care" ? "Papatya Bakım Merkezi" : "Lale Yaşam Merkezi", kind: shape === "nursing" ? "rest_home" : shape === "care" ? "care_center" : "mixed", seen_deadline: "10:00:00", night_check_time: "02:00:00", module_overrides: {} })];
    tables.org_units = (tables.org_units ?? []).map((row) => ({ ...row, service_type: shape === "nursing" ? "residential" : "care", ratio_limit: null }));
    if (shape !== "mixed") tables.org_patients = [];
  }
  tables.org_patients = (tables.org_patients ?? []).map((row) => ({ facility_id: null, ...row }));
  if (shape === "home") tables.org_patients = [];
  rpcs.org_facility_residents = () => (shape === "home" ? [] : [residentRow("1", "Ayten Demir", ["1", "A", "1", "101"])]);
}

/** The import functions of the server, simplified: enough of the rules to walk the wizard from end to end. */
export function seedImport(fake: Fake, options: ImportServerOptions = {}): { imports: Map<string, { kind: string; results: Map<number, Row>; record: Row }> } {
  const { rpcs, tables } = fake.state;
  const imports = new Map<string, { kind: string; results: Map<number, Row>; record: Row }>();
  let applies = 0;
  const isKnownBed = (values: Record<string, string>): boolean => {
    const unit = (tables.org_units ?? []).find((item) => item.name === values.unit);
    const room = (tables.org_rooms ?? []).find((item) => item.unit_id === unit?.id && item.name === values.room);
    return (tables.org_beds ?? []).some((item) => item.room_id === room?.id && item.label === values.bed);
  };
  const counts = (results: Iterable<Row>): Record<string, number> => [...results].reduce<Record<string, number>>((sum, item) => ({ ...sum, [String(item.status)]: (sum[String(item.status)] ?? 0) + 1 }), {});
  const refuse = (): void => {
    if (options.isDemo) throw new DbError("ORG_DEMO_READ_ONLY");
  };

  rpcs.org_import_state = () => ({
    is_open: options.isOpen ?? true, can_import: !options.isDemo && !options.blockedBy, is_demo: options.isDemo ?? false, blocked_by: options.isDemo ? "ORG_DEMO_READ_ONLY" : (options.blockedBy ?? null),
    kinds: (tables.org_facilities ?? []).length > 0 ? ["structure", "residents", "patients", "contacts", "staff"] : ["patients", "contacts", "staff"],
    max_rows: 2000, daily_left: options.dailyLeft ?? 5000, seats: { limit: 10, used: 2 }, open_imports: options.open ?? [], recent_imports: options.recent ?? [],
  });
  rpcs.org_seat_usage = () => [{ seat_limit: 10, seats_used: 2 }];
  rpcs.org_import_check = ({ p_kind, p_rows, p_planned }) => {
    const planned = new Set((p_planned as Record<string, string>[]).map((place) => `${place.unit}|${place.room}|${place.bed}`));
    const rows = (p_rows as Sent[]).map((sent) => {
      const special = options.checkRow?.(sent);
      if (special) return { row: sent.row, code: null, field: null, warnings: [], match_id: null, match_row: null, ...special };
      const { values } = sent;
      const isPlaced = p_kind === "residents" && values.bed !== undefined;
      const isMissing = isPlaced && !isKnownBed(values);
      const isPlanned = isMissing && planned.has(`${values.unit}|${values.room}|${values.bed}`);
      return { row: sent.row, status: isMissing ? (isPlanned ? "ready_after_structure" : "error") : "ready", code: isMissing && !isPlanned ? "BED_NOT_FOUND" : null, field: isMissing && !isPlanned ? "bed" : null, warnings: [], match_id: null, match_row: null, needs_structure: isPlanned };
    });
    return { rows, missing_structure: { units: [], rooms: [], beds: [] }, capacity: p_kind === "residents" ? { licensed_capacity: options.licensed ?? 400, in_use: 1, would_use: 1, bed_count: 4 } : null };
  };
  rpcs.org_import_start = (args) => {
    refuse();
    const id = `i-${String(args.p_client_key)}`;
    const before = imports.get(id);
    if (!before) imports.set(id, { kind: String(args.p_kind), results: new Map(), record: recordRow({ import_id: id, kind: args.p_kind, facility_id: args.p_facility_id, batch_key: args.p_batch_key, fingerprint: args.p_fingerprint, row_total: args.p_row_total, status: "open", finished_at: null }) });
    return { import_id: id, is_resumed: before !== undefined, done_rows: [...(before?.results.values() ?? [])].filter((item) => item.status !== "error").map((item) => item.row), finished_before: null };
  };
  rpcs.org_import_apply = async ({ p_import_id, p_rows }) => {
    applies += 1;
    await options.onApply?.(applies);
    const own = imports.get(String(p_import_id));
    if (!own) throw new DbError("NOT_FOUND");
    const rows = (p_rows as Sent[]).map((sent) => {
      const result = { row: sent.row, status: sent.decision === "skip" ? "skipped" : "created", code: null, field: null, entity_id: `e-${sent.row}`, match_row: null, ...options.applyRow?.(sent, own.kind) };
      own.results.set(sent.row, result);
      if (own.kind === "staff" && result.status === "created") tables.org_import_staff_drafts = [...(tables.org_import_staff_drafts ?? []), { id: `d-${sent.row}`, import_id: p_import_id, email: sent.values.email, role: sent.values.role, status: "draft", row_no: sent.row }];
      return result;
    });
    return { rows, counts: counts(own.results.values()) };
  };
  rpcs.org_import_finish = ({ p_import_id }) => {
    const own = imports.get(String(p_import_id));
    if (own) imports.set(String(p_import_id), { ...own, record: { ...own.record, status: "finished", finished_at: minutesAgo(0) } });
    return { counts: counts(own?.results.values() ?? []) };
  };
  rpcs.org_import_report = ({ p_import_id }) => {
    const own = imports.get(String(p_import_id));
    const listed = [...(options.open ?? []), ...(options.recent ?? [])].find((item) => item.import_id === p_import_id);
    const rows = own ? [...own.results.values()] : [{ row: 2, status: "created", code: null, field: null, entity_id: "e-2", match_row: null }, { row: 3, status: "error", code: "FACILITY_BED_OCCUPIED", field: "bed", entity_id: null, match_row: null }];
    const people = rows.filter((item) => item.status === "created").map((item) => ({ row: item.row, org_patient_id: `p-${String(item.row)}`, display_name: `Örnek Kişi ${String(item.row)}` }));
    return { import: own?.record ?? listed ?? recordRow(), rows, todo: { consent_missing: people, no_bed: people.slice(0, 1), no_contact: people.slice(0, 2), profile_review: 0, drafts: 0 } };
  };
  rpcs.org_import_undo = ({ p_dry_run }) => ({ removed: { units: 1, rooms: 2, beds: 4, people: 3, contacts: 4, drafts: 0 }, kept: [{ row: 5, entity: "resident", code: "TOUCHED" }], is_done: p_dry_run === true || true });
  rpcs.org_import_staff_sync = () => {
    tables.org_import_staff_drafts = [];
    return { sent: 1, draft: 0 };
  };
  return { imports };
}

export const homePatient = (id: string, name: string): Row => ({ ...patientRow(id, name), facility_id: null });
