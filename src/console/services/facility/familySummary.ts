import type { FamilySummarySettings } from "../../types/facilityGaps2";
import { isRow, num, run, str, type Row } from "../call";
import type { OrgResult } from "../orgSession";
import { getSupabase } from "../supabase";
import { anything, runFacilityMed } from "./call";

/**
 * The daily summary for the family (CARE-HOME-API §12.5): a switch of the facility with its hour, and a switch per
 * resident; both are off by default. The columns of `20270201000037` are read apart from the older ones, so a database
 * without them fails this read only.
 */
const hhmm = (value: unknown): string | null => (typeof value === "string" && /^\d{2}:\d{2}/.test(value) ? value.slice(0, 5) : null);
const first = <T,>(parse: (row: Row) => T | null) => (data: unknown): T | null => (Array.isArray(data) && isRow(data[0]) ? parse(data[0]) : null);

export function parseFamilySummarySettings(r: Row): FamilySummarySettings | null {
  const time = hhmm(r.family_summary_time);
  return typeof r.family_summary_enabled === "boolean" && time ? { isEnabled: r.family_summary_enabled, time } : null;
}
export const fetchFamilySummarySettings = (facilityId: string): Promise<OrgResult<FamilySummarySettings>> =>
  run(() => getSupabase().from("org_facilities").select("id, family_summary_enabled, family_summary_time").eq("id", facilityId), first(parseFamilySummarySettings));

/** Owner and manager. The hour is 12:00–22:00 on the facility's clock; `time` null keeps it. */
export const setFacilityFamilySummary = (facilityId: string, isEnabled: boolean, time: string | null): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("facility_set_family_summary", { p_facility_id: facilityId, p_enabled: isEnabled, p_time: time }), anything);

export const fetchResidentFamilySummary = (orgPatientId: string): Promise<OrgResult<boolean>> =>
  run(() => getSupabase().from("org_residents").select("org_patient_id, family_summary_on").eq("org_patient_id", orgPatientId), first((r) => (typeof r.family_summary_on === "boolean" ? r.family_summary_on : null)));

/** Owner and manager; switching it on needs the granted consent of the group. */
export const setResidentFamilySummary = (orgPatientId: string, isOn: boolean): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("org_resident_set_family_summary", { p_org_patient_id: orgPatientId, p_on: isOn }), anything);

/* ---- §13.10 What must hold before the summary can be switched on, and the owner's statement ---- */
export interface FamilySummaryReadiness {
  isAllowed: boolean;
  ack: { requiredVersion: string; givenAt: string | null; givenByName: string | null; isCurrent: boolean };
  isDpaCurrent: boolean;
  eligibleResidents: number;
  lastPushAt: string | null;
  isEnabled: boolean;
  canEnable: boolean;
  canAck: boolean;
}
export function parseReadiness(data: unknown): FamilySummaryReadiness | null {
  if (!isRow(data) || !isRow(data.ack) || typeof data.is_allowed !== "boolean") return null;
  const requiredVersion = str(data.ack.required_version);
  if (!requiredVersion) return null;
  return {
    isAllowed: data.is_allowed,
    ack: { requiredVersion, givenAt: str(data.ack.given_at), givenByName: str(data.ack.given_by_name), isCurrent: data.ack.is_current === true },
    isDpaCurrent: data.is_dpa_current === true, eligibleResidents: num(data.eligible_residents) ?? 0, lastPushAt: str(data.last_push_at),
    isEnabled: data.family_summary_enabled === true, canEnable: data.can_enable === true, canAck: data.can_ack === true,
  };
}
export const fetchReadiness = (facilityId: string): Promise<OrgResult<FamilySummaryReadiness>> =>
  runFacilityMed(() => getSupabase().rpc("org_family_summary_readiness", { p_facility_id: facilityId }), parseReadiness);

/** The owner only: the organisation states that it informed the families, for the version in force. */
export const ackFamilySummary = (orgId: string, version: string): Promise<OrgResult<true>> =>
  runFacilityMed(() => getSupabase().rpc("org_ack_family_summary", { p_org_id: orgId, p_version: version }), anything);

/* ---- §13.11 Retention periods of the clinical records (read-only) ---- */
export const RETENTION_KINDS = ["dose_records", "controlled", "handover", "orders", "assessments", "care_plans", "incidents", "care_logs", "visitors"] as const;
export type RetentionKind = (typeof RETENTION_KINDS)[number];
export interface RetentionSummary { isPruneEnabled: boolean; months: Partial<Record<RetentionKind, number>> }
export function parseRetention(data: unknown): RetentionSummary | null {
  if (!isRow(data) || !isRow(data.months)) return null;
  const source: Row = data.months;
  const months = Object.fromEntries(RETENTION_KINDS.flatMap((kind) => { const value = num(source[kind]); return value === null ? [] : [[kind, value] as const]; }));
  return { isPruneEnabled: data.clinical_prune_enabled === true, months };
}
export const fetchRetention = (): Promise<OrgResult<RetentionSummary>> =>
  runFacilityMed(() => getSupabase().rpc("enterprise_retention_summary"), parseRetention);
