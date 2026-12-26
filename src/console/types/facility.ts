/**
 * Facility mode ("tesis kipi") of the console. Written by hand from `apps/premuri/docs/CARE-HOME-API.md` §2–§6 and the
 * tables of `20270201000001`–`…06`; the console keeps no generated database types.
 */
export const UNIT_KINDS = ["floor", "block", "ward"] as const;
export type UnitKind = (typeof UNIT_KINDS)[number];
export const BED_STATUSES = ["active", "out_of_service"] as const;
export type BedStatus = (typeof BED_STATUSES)[number];
export const RESIDENT_STATUSES = ["applicant", "waitlisted", "pending_consent", "admitted", "on_leave", "in_hospital", "missing", "discharged", "deceased"] as const;
export type ResidentStatus = (typeof RESIDENT_STATUSES)[number];
export const CONSENT_STATES = ["none", "pending", "granted", "declined", "revoked"] as const;
export type ConsentState = (typeof CONSENT_STATES)[number];
export const GENDERS = ["female", "male", "other"] as const;
export type Gender = (typeof GENDERS)[number];
export const MOVE_REASONS = ["admission", "care_need", "resident_request", "room_maintenance", "isolation", "other"] as const;
export type MoveReason = (typeof MOVE_REASONS)[number];
export const CLINICAL_TITLES = ["nurse", "health_officer", "physician", "care_staff", "social_worker", "dietitian", "physiotherapist", "psychologist", "other"] as const;
export type ClinicalTitle = (typeof CLINICAL_TITLES)[number];
export const CAPABILITIES = ["can_administer_meds", "can_witness_controlled", "can_edit_orders", "can_approve_care_plan", "can_lead_shift"] as const;
export type Capability = (typeof CAPABILITIES)[number];
export type CapabilitySet = Record<Capability, boolean>;
export const DUTY_STATUSES = ["open", "completed", "auto_closed"] as const;
export type DutyStatus = (typeof DUTY_STATUSES)[number];

export interface Facility {
  id: string;
  name: string;
  capacity: number;
  licenseRef: string | null;
  timeZone: string;
  /** "HH:MM", in the facility's time zone. */
  roundTimes: string[];
  roundGraceMin: number;
  isClosed: boolean;
}
export interface Unit { id: string; facilityId: string; name: string; kind: UnitKind; defaultCareLevel: string | null; sortOrder: number; isArchived: boolean }
export interface Room { id: string; unitId: string; name: string; capacity: number; sortOrder: number }
export interface Bed { id: string; roomId: string; label: string; status: BedStatus }
export interface Structure { units: Unit[]; rooms: Room[]; beds: Bed[] }

/** One row of `org_facility_residents`. `careLevel` is null while there is no consent. */
export interface Resident {
  orgPatientId: string;
  groupId: string | null;
  displayName: string;
  externalRef: string | null;
  status: ResidentStatus;
  careLevel: string | null;
  birthYear: number | null;
  gender: Gender | null;
  admittedOn: string | null;
  consent: ConsentState;
  unitId: string | null;
  unitName: string | null;
  roomId: string | null;
  roomName: string | null;
  bedId: string | null;
  bedLabel: string | null;
}

/** One row of `org_facility_overview`; `unitId` null = the whole facility. Numbers only. */
export interface UnitOverview {
  unitId: string | null;
  unitName: string | null;
  bedsUsable: number;
  bedsOccupied: number;
  bedsReserved: number;
  bedsOutOfService: number;
  residentsPresent: number;
  staff: number;
  onDuty: number;
  openAlerts: number;
}

export interface ResidentContact {
  id: string;
  fullName: string;
  relation: string | null;
  phone: string | null;
  isLegalRepresentative: boolean;
  guardianshipRef: string | null;
  guardianshipOn: string | null;
  isPrimary: boolean;
}
export interface ContactInput extends Omit<ResidentContact, "id"> { id: string | null }

export interface UnitStaffLink { unitId: string; memberId: string }
export interface StaffTitle { memberId: string; title: ClinicalTitle | null }
export interface StaffCapabilityRow { memberId: string; capabilities: CapabilitySet }
export interface CoordinatorUnit { memberId: string; unitId: string }

export interface ShiftTemplate { id: string; facilityId: string; name: string; startTime: string; durationMin: number; colorKey: string }
export interface UnitShift { id: string; unitId: string; userId: string | null; nameOnRecord: string | null; templateId: string | null; startsAt: string; endsAt: string; isLead: boolean }
export interface WeekCopy { created: number; skipped: { shiftId: string; reason: string }[] }

export interface DutySession {
  id: string;
  unitId: string;
  userId: string | null;
  nameOnRecord: string | null;
  plannedStart: string | null;
  plannedEnd: string | null;
  startedAt: string;
  endedAt: string | null;
  isOffline: boolean;
  status: DutyStatus;
}
