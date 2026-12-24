import type { GroupConsent, OrgPatient, StaffLink } from "../types/org";
import { currentConsent } from "../services/patients";
import { matches } from "./format";

/** One line of the management view: the register joined with consents and staff rows (DESIGN-CONSOLE §8.6). */
export type ConsentLabel = "granted" | "attested" | "pending" | "declined" | "revoked" | "none";
export interface ManageRow { patient: OrgPatient; consent: ConsentLabel; leadIds: string[]; staffCount: number }

export function consentLabel(consent: GroupConsent | null): ConsentLabel {
  if (!consent) return "none";
  return consent.status === "granted" && consent.method === "written_attestation" ? "attested" : consent.status;
}

export function toManageRows(patients: readonly OrgPatient[], consents: readonly GroupConsent[], links: readonly StaffLink[]): ManageRow[] {
  return patients.map((patient) => {
    const staff = links.filter((link) => link.groupId === patient.groupId);
    return {
      patient,
      consent: consentLabel(currentConsent(consents.filter((consent) => consent.groupId !== null && consent.groupId === patient.groupId))),
      leadIds: staff.filter((link) => link.role === "admin").map((link) => link.memberId),
      staffCount: staff.length,
    };
  });
}

export interface ManageFilter { query: string; onlyWaiting: boolean; showClosed: boolean }
const isClosed = (row: ManageRow): boolean => row.patient.status === "archived" || row.patient.status === "detached";
export const isWaiting = (row: ManageRow): boolean => !isClosed(row) && row.consent !== "granted" && row.consent !== "attested";

export const filterManage = (rows: readonly ManageRow[], filter: ManageFilter): ManageRow[] =>
  rows.filter(
    (row) => (filter.showClosed || !isClosed(row)) && (!filter.onlyWaiting || isWaiting(row)) && matches(filter.query, row.patient.displayName, row.patient.externalRef, row.patient.addressLine),
  );
