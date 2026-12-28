import { done, isRow, run, runPaged, str, type PagedResult, type Row } from "./call";
import { IMPORT_RPC } from "./importContract";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/**
 * Relatives of a home-care patient as the organisation wrote them down (CONSOLE-IMPORT-PLAN §6.3). They are not the
 * family's own emergency contacts: nobody here is told anything, and an SOS does not reach them.
 */
export interface PatientContact { id: string; fullName: string; relation: string | null; phone: string | null; isPrimary: boolean }
export type PatientContactDraft = Omit<PatientContact, "id"> & { id: string | null };

function parseContact(r: Row): PatientContact | null {
  const [id, fullName] = [str(r.id), str(r.full_name)];
  return id && fullName ? { id, fullName, relation: str(r.relation), phone: str(r.phone), isPrimary: r.is_primary === true } : null;
}

export const fetchPatientContacts = (orgPatientId: string): Promise<PagedResult<PatientContact>> =>
  runPaged((from, to) => getSupabase().from("org_patient_contacts").select("id, full_name, relation, phone, is_primary").eq("org_patient_id", orgPatientId).order("is_primary", { ascending: false }).order("created_at").order("id").range(from, to), parseContact);

/** Answers with the id of the contact. */
export const savePatientContact = (orgPatientId: string, contact: PatientContactDraft): Promise<OrgResult<string>> =>
  run(
    () => getSupabase().rpc(IMPORT_RPC.contactSave, {
      p_org_patient_id: orgPatientId, p_contact_id: contact.id, p_full_name: contact.fullName, p_relation: contact.relation, p_phone: contact.phone, p_is_primary: contact.isPrimary,
    }),
    (data) => (isRow(data) ? str(data.contact_id) : null),
  );

export const deletePatientContact = (contactId: string): Promise<OrgResult<true>> => run(() => getSupabase().rpc(IMPORT_RPC.contactDelete, { p_contact_id: contactId }), done);

/** A resident of a facility has relatives of another kind, on the resident's own page; only a person looked after at home belongs here. */
export const fetchIsHomePatient = (orgPatientId: string): Promise<OrgResult<boolean>> =>
  run(() => getSupabase().from("org_patients").select("id, facility_id").eq("id", orgPatientId).maybeSingle(), (data) => isRow(data) && str(data.facility_id) === null);
