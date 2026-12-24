import { currentConsent } from "../services/patients";
import type { GroupConsent, OrgPatient } from "../types/org";

/** Groups that are neither archived nor handed back to the family. */
export const livePatients = (patients: readonly OrgPatient[]): OrgPatient[] => patients.filter((patient) => patient.groupId !== null && (patient.status === "active" || patient.status === "pending_consent"));

/** Active groups with a granted consent: the only ones that take shifts and give reports. */
export function openGroupIds(patients: readonly OrgPatient[], consents: readonly GroupConsent[]): ReadonlySet<string> {
  const hasConsent = (groupId: string) => currentConsent(consents.filter((consent) => consent.groupId === groupId))?.status === "granted";
  return new Set(patients.flatMap((patient) => (patient.groupId && patient.status === "active" && hasConsent(patient.groupId) ? [patient.groupId] : [])));
}
