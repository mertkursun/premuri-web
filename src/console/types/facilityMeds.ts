/**
 * Faz B of facility mode on the console: medication orders, the controlled register, the administration chart,
 * wristbands and the handover feed. Written by hand from `apps/premuri/docs/CARE-HOME-API.md` §11 (`…19`–`…25`).
 */
export const ORDER_STATUSES = ["active", "held", "stopped"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const ADMIN_MODES = ["self", "reminded", "staff"] as const;
export type AdminMode = (typeof ADMIN_MODES)[number];
export const ORDER_ROUTES = ["oral", "sublingual", "topical", "inhaled", "injection", "rectal", "eye", "ear", "nasal", "transdermal", "other"] as const;
export type OrderRoute = (typeof ORDER_ROUTES)[number];
export const ORDER_FILTERS = ["all", "missing_order", "unverified", "controlled", "prn", "inactive", "self"] as const;
export type OrderFilter = (typeof ORDER_FILTERS)[number];
export const CALLER_ROLES = ["owner", "manager", "coordinator"] as const;

/** Where a resident stays; all null for a resident without a bed. */
export interface Place { unitId: string | null; unitName: string | null; roomName: string | null; bedLabel: string | null }

export interface MedOrder {
  status: OrderStatus;
  adminMode: AdminMode;
  selfReviewDueOn: string | null;
  prescriberName: string | null;
  orderedOn: string | null;
  route: OrderRoute | null;
  indication: string | null;
  startsOn: string | null;
  endsOn: string | null;
  isPrn: boolean;
  prnMinIntervalMin: number | null;
  prnMaxPerDay: number | null;
  prnFollowupAfterMin: number | null;
  isControlled: boolean;
  requiresWitness: boolean;
  isVerified: boolean;
  enteredByName: string | null;
  enteredAt: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  /** The caller entered it: the server refuses their verification. */
  isOwnEntry: boolean;
}
export interface MedOrderRow extends Place {
  medicationId: string;
  orgPatientId: string;
  residentName: string;
  name: string;
  dosage: string | null;
  /** "HH:MM" of the medication's schedule, as the app wrote it. */
  times: string[];
  order: MedOrder | null;
}
export interface MedOrdersPage { total: number; limit: number; offset: number; canEditOrders: boolean; items: MedOrderRow[] }

/** What `facility_order_save` accepts (every key optional on the server; the form always sends all of them). */
export interface OrderInput {
  prescriberName: string | null;
  orderedOn: string | null;
  route: OrderRoute | null;
  indication: string | null;
  startsOn: string | null;
  endsOn: string | null;
  isPrn: boolean;
  prnMinIntervalMin: number | null;
  prnMaxPerDay: number | null;
  prnFollowupAfterMin: number | null;
  isControlled: boolean;
  requiresWitness: boolean;
}

export const COUNT_STATUSES = ["pending_witness", "confirmed", "expired", "declined"] as const;
export type CountStatus = (typeof COUNT_STATUSES)[number];
export interface ControlledCount { countId: string; counted: number; expected: number; status: CountStatus; countedByName: string | null; witnessName: string | null; createdAt: string; decidedAt: string | null }
export interface ControlledMed extends Place {
  medicationId: string;
  residentName: string;
  name: string;
  dosage: string | null;
  isArchived: boolean;
  isControlled: boolean;
  orderStatus: OrderStatus | null;
  currentQuantity: number | null;
  /** Null = the book is empty. */
  balance: number | null;
  lastEntryAt: string | null;
  entries: number;
  unwitnessedEntries: number;
  isStockDifferent: boolean;
  hasPendingCount: boolean;
  lastCount: ControlledCount | null;
}
export interface ControlledMedList { isTruncated: boolean; items: ControlledMed[] }

export const BOOK_KINDS = ["receipt", "administer", "waste", "count", "return"] as const;
export type BookKind = (typeof BOOK_KINDS)[number];
export interface BookEntry { id: number; kind: BookKind; quantity: number; balanceAfter: number; actorName: string | null; witnessName: string | null; isUnwitnessed: boolean; occurredAt: string }
export interface BookHead { medicationId: string; name: string; dosage: string | null; residentName: string; isControlled: boolean; currentQuantity: number | null; balance: number | null }
export interface ControlledBookPage { medication: BookHead; entries: BookEntry[]; nextBeforeId: number | null; counts: ControlledCount[] }

export const SLOT_STATES = ["given", "not_available", "postponed", "withheld", "absent", "declined", "not_expected", "missed", "pending"] as const;
export type SlotState = (typeof SLOT_STATES)[number];
export const WITNESS_STATUSES = ["pending", "confirmed", "expired", "declined"] as const;
export type WitnessStatus = (typeof WITNESS_STATUSES)[number];
export interface MarSlot {
  doseTime: string;
  state: SlotState;
  isPlanned: boolean;
  isPrompted: boolean;
  reasonCode: string | null;
  note: string | null;
  recordedByName: string | null;
  recordedAt: string | null;
  isFromQueue: boolean;
  witnessStatus: WitnessStatus | null;
  witnessName: string | null;
  conflicts: number;
}
export interface MarDay { day: string; slots: MarSlot[] }
export interface MarPrn { logId: string; givenAt: string; givenByName: string | null; reasonCode: string | null; note: string | null; isOverLimit: boolean; followupDueAt: string | null; followupAt: string | null; followupNote: string | null; followupByName: string | null; witnessStatus: WitnessStatus | null; witnessName: string | null }
export interface MarOtherDose { logId: string; givenAt: string; givenByName: string | null }
export interface MarMedication {
  medicationId: string;
  name: string;
  dosage: string | null;
  isArchived: boolean;
  isDeleted: boolean;
  order: Pick<MedOrder, "status" | "adminMode" | "isPrn" | "isControlled" | "isVerified"> | null;
  days: MarDay[];
  prn: MarPrn[];
  otherDoses: MarOtherDose[];
}
export const MAR_TOTAL_KEYS = ["planned", "given", "declined", "not_given_reasoned", "postponed", "missed", "pending", "not_expected", "unplanned", "prn", "other_doses", "voids", "conflicts"] as const;
export type MarTotalKey = (typeof MAR_TOTAL_KEYS)[number];
export const VOID_KINDS = ["undo", "witness_expired", "conflict", "exception_reverted"] as const;
export type VoidKind = (typeof VOID_KINDS)[number];
export const VOID_WHATS = ["dose", "prn", "not_available", "postponed", "withheld", "absent", "declined", "prompted"] as const;
export type VoidWhat = (typeof VOID_WHATS)[number];
export interface MarVoid { medicationId: string; doseDate: string | null; doseTime: string | null; kind: VoidKind; what: VoidWhat; recordedByName: string | null; voidedByName: string | null; isBySystem: boolean; voidedAt: string }
export const CONFLICT_OUTCOMES = ["given", "not_available", "postponed", "withheld", "absent", "declined"] as const;
export type ConflictOutcome = (typeof CONFLICT_OUTCOMES)[number];
export const CONFLICT_RESOLUTIONS = ["mine_valid", "other_valid", "both_kept"] as const;
export type ConflictResolution = (typeof CONFLICT_RESOLUTIONS)[number];
export interface MarConflict { conflictId: string; medicationId: string; doseDate: string; doseTime: string; outcome: ConflictOutcome; recordedByName: string | null; receivedAt: string; resolution: ConflictResolution | null; resolvedByName: string | null }
export interface Mar extends Place {
  orgPatientId: string;
  displayName: string;
  birthYear: number | null;
  from: string;
  to: string;
  today: string;
  roundGraceMin: number;
  totals: Record<MarTotalKey, number>;
  medications: MarMedication[];
  voids: MarVoid[];
  conflicts: MarConflict[];
}

/** One resident of the wristband list. The token itself is never kept by the console. */
export interface Wristband extends Place { orgPatientId: string; displayName: string; birthYear: number | null; hasToken: boolean; issuedAt: string | null; issuedByName: string | null }
export interface WristbandList { isScanRequired: boolean; isTruncated: boolean; items: Wristband[] }
/** A wristband as the print view holds it: `token` is the whole content of the QR, and stays in the memory of that view. */
export interface PrintBand extends Wristband { token: string | null }
export interface PrintBandList { isTruncated: boolean; items: PrintBand[] }
export const PRINT_MODES = ["all", "fresh", "chosen"] as const;
export type PrintMode = (typeof PRINT_MODES)[number];

export const HANDOVER_CATEGORIES = ["health", "medication", "nutrition", "behavior", "family", "equipment", "other"] as const;
export type HandoverCategory = (typeof HANDOVER_CATEGORIES)[number];
export const HANDOVER_AUTO_KINDS = ["postponed_dose", "prn_followup", "dose_conflict", "resident_absent"] as const;
export type HandoverAutoKind = (typeof HANDOVER_AUTO_KINDS)[number];
export interface HandoverNote { id: string; residentName: string | null; category: HandoverCategory; isHigh: boolean; body: string; isOpenTask: boolean; closedAt: string | null; authorName: string | null; createdAt: string }
export interface HandoverAuto { kind: HandoverAutoKind; residentName: string | null; medicationName: string | null; doseTime: string | null; dueAt: string | null }
export interface HandoverSession { userId: string; displayName: string | null; startedAt: string; ackedThrough: string | null }
export interface Handover { notes: HandoverNote[]; auto: HandoverAuto[]; sessions: HandoverSession[] }

/** The witnessed as-needed dose the console records (`org_facility_controlled_prn`, 20270209000001). */
export const PRN_REASONS = ["pain", "fever", "nausea", "anxiety", "insomnia", "constipation", "breathing", "other"] as const;
export type PrnReason = (typeof PRN_REASONS)[number];
export const PRN_NOTE_MAX = 120;
export interface ControlledPrnItem extends Place {
  medicationId: string;
  residentName: string;
  name: string;
  dosage: string | null;
  indication: string | null;
  currentQuantity: number | null;
  minIntervalMin: number | null;
  maxPerDay: number | null;
  lastGivenAt: string | null;
  givenToday: number;
  pending: { witnessName: string | null; expiresAt: string } | null;
}
export interface WitnessOption { userId: string; name: string; unitName: string | null }
export interface ControlledPrnList { canRecord: boolean; isScanRequired: boolean; items: ControlledPrnItem[]; witnesses: WitnessOption[] }
export interface PrnDoseInput { medicationId: string; clientId: string; reason: PrnReason; witnessUserId: string; note: string | null; isOverLimit: boolean }
export type PrnDoseResult =
  | { status: "given" | "already" | "order_inactive" | "self_mode" }
  | { status: "limit"; kind: "interval" | "daily"; nextAt: string | null }
  | { status: "locked"; givenAt: string | null; giverName: string | null };
