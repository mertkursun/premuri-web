import { LINE_SAVE_STATUSES, type EmergencyLine, type GroupContact, type GroupContacts, type LineSaveStatus } from "../types/org";
import { hasOnly, isRow, num, oneOf, run, str, strict, type Row } from "./call";
import type { OrgError } from "./errors";
import type { OrgResult } from "./orgSession";
import { getSupabase } from "./supabase";

/**
 * The organization's emergency line and the console's read of the line a group sees plus the contacts the
 * organization itself added (gap plan G29, G28; `20270120000008_org_emergency_lines.sql`, `…21`: the family's own
 * contacts are never returned). Owner and manager write a line, the three console roles read.
 * `console_group_contacts` writes one audit row per call: it runs only when somebody asks for it.
 */
const LINE_KEYS = ["line_id", "label", "phone", "team_id", "is_active", "created_at", "group_count"];
const CONTACT_KEYS = ["id", "name", "relationship", "phone", "is_linked"];

/** A text, nothing (null), or `undefined` for a value of another type. */
const text = (value: unknown): string | null | undefined => (value === null ? null : typeof value === "string" ? value.trim() || null : undefined);

export function parseLine(r: Row): EmergencyLine | null {
  if (!hasOnly(r, LINE_KEYS)) return null;
  const lineId = str(r.line_id);
  const label = str(r.label);
  const phone = str(r.phone);
  const createdAt = str(r.created_at);
  const groupCount = num(r.group_count);
  const teamId = text(r.team_id);
  if (!lineId || !label || !phone || !createdAt || groupCount === null || teamId === undefined || typeof r.is_active !== "boolean") return null;
  return { lineId, label, phone, teamId, isActive: r.is_active, createdAt, groupCount };
}

/** Every line of the organization, closed ones included, in the server's order (open first, general first). */
export const fetchEmergencyLines = (orgId: string): Promise<OrgResult<EmergencyLine[]>> =>
  run(() => getSupabase().rpc("console_emergency_lines", { p_org_id: orgId }), (data) => strict(data, parseLine));

export interface LineInput { lineId: string | null; label: string; phone: string; teamId: string | null; isActive: boolean }
export interface LineChange { lineId: string; status: LineSaveStatus }
/** `takenLabel`: the open line of the same scope, when the server names it with ORG_LINE_SCOPE_TAKEN. */
export type LineSaveResult = { ok: true; data: LineChange } | { ok: false; error: OrgError; takenLabel: string | null };

function parseLineChange(data: unknown): LineChange | null {
  if (!isRow(data) || !hasOnly(data, ["line_id", "status"])) return null;
  const lineId = str(data.line_id);
  const status = oneOf(LINE_SAVE_STATUSES, data.status);
  return lineId && status ? { lineId, status } : null;
}

/** The error detail of ORG_LINE_SCOPE_TAKEN is `{"label": "<open line>"}` as text. */
export function takenLabelOf(error: unknown): string | null {
  if (!isRow(error) || error.message !== "ORG_LINE_SCOPE_TAKEN" || typeof error.details !== "string") return null;
  try {
    const detail: unknown = JSON.parse(error.details);
    return isRow(detail) ? str(detail.label) : null;
  } catch {
    return null;
  }
}

/** A new line (`lineId` null) or a change of label, number and open / closed. The scope of a line never changes. */
export async function saveEmergencyLine(orgId: string, line: LineInput): Promise<LineSaveResult> {
  let takenLabel: string | null = null;
  const result = await run(async () => {
    const reply = await getSupabase().rpc("org_save_emergency_line", {
      p_org_id: orgId, p_line_id: line.lineId, p_label: line.label, p_phone: line.phone, p_team_id: line.teamId, p_is_active: line.isActive,
    });
    takenLabel = takenLabelOf(reply.error);
    return reply;
  }, parseLineChange);
  return result.ok ? result : { ...result, takenLabel };
}

function parseContact(r: Row): GroupContact | null {
  if (!hasOnly(r, CONTACT_KEYS)) return null;
  const id = str(r.id);
  const name = text(r.name);
  const relationship = text(r.relationship);
  const phone = text(r.phone);
  if (!id || name === undefined || relationship === undefined || phone === undefined || typeof r.is_linked !== "boolean") return null;
  return { id, name, relationship, phone, isLinked: r.is_linked };
}

export function parseGroupContacts(data: unknown): GroupContacts | null {
  if (!isRow(data) || !hasOnly(data, ["line", "contacts"])) return null;
  const contacts = strict(data.contacts, parseContact);
  if (!contacts) return null;
  if (data.line === null) return { line: null, contacts };
  if (!isRow(data.line) || !hasOnly(data.line, ["label", "phone"])) return null;
  const label = str(data.line.label);
  const phone = str(data.line.phone);
  return label && phone ? { line: { label, phone }, contacts } : null;
}

/** One call = one `contacts_read` audit row. Needs the patient's consent: ORG_CONSENT_REQUIRED otherwise. */
export const fetchGroupContacts = (groupId: string): Promise<OrgResult<GroupContacts>> =>
  run(() => getSupabase().rpc("console_group_contacts", { p_group_id: groupId }), parseGroupContacts);
