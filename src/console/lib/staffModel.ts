import { ORG_ROLES, type ConsoleRole, type OrgRole, type StaffMember } from "../types/org";

/** Pure rules of the staff screens (DESIGN-CONSOLE §8.9, §8.10; roles from ENTERPRISE-PRD §4.1). */
export const INVITE_MAX = 100;
const EMAIL_MAX = 254;
/** The same check as the server (`_shared/orgInviteCore.ts`), so the preview and the result agree. */
const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const SEAT_WARNING_RATIO = 0.9;

export interface ParsedEmails {
  valid: string[];
  invalid: { line: number; text: string }[];
  /** Addresses that appeared more than once and are sent once. */
  duplicates: number;
}

/** Splits a pasted list (lines, commas, semicolons, "Name <mail>"); keeps the line number of everything unusable. */
export function parseEmailList(raw: string): ParsedEmails {
  const tokens = raw.split(/\r?\n/).flatMap((text, index) =>
    text.split(/[,;\t]/).map((part) => part.trim()).filter(Boolean).map((part) => ({ line: index + 1, text: part, email: (/<([^<>]+)>\s*$/.exec(part)?.[1] ?? part).trim().toLowerCase() })),
  );
  const isValid = (email: string) => email.length <= EMAIL_MAX && !email.includes("..") && EMAIL.test(email);
  const good = tokens.filter((token) => isValid(token.email)).map((token) => token.email);
  const valid = [...new Set(good)];
  return { valid, invalid: tokens.filter((token) => !isValid(token.email)).map(({ line, text }) => ({ line, text })), duplicates: good.length - valid.length };
}

/** Only active caregivers take a seat. */
export const usedSeats = (staff: readonly StaffMember[]): number => staff.filter((member) => member.status === "active" && member.role === "caregiver").length;

export type SeatLevel = "normal" | "low" | "full";
export function seatLevel(used: number, limit: number): SeatLevel {
  if (used >= limit) return "full";
  return used / limit >= SEAT_WARNING_RATIO ? "low" : "normal";
}

export const canManageStaff = (role: ConsoleRole): boolean => role === "owner" || role === "manager";

/** A manager may neither make nor change an owner; the server enforces the same rule. */
export function assignableRoles(actor: ConsoleRole, target: OrgRole): OrgRole[] {
  if (actor === "owner") return [...ORG_ROLES];
  if (actor === "manager" && target !== "owner") return ORG_ROLES.filter((role) => role !== "owner");
  return [];
}

export function canOffboard(actor: ConsoleRole, target: Pick<StaffMember, "role" | "status" | "userId">, actorUserId: string | null): boolean {
  if (target.status !== "active" || target.userId === actorUserId) return false;
  return actor === "owner" || (actor === "manager" && target.role !== "owner");
}

/** Only an owner resets the console's two-step verification, of an active manager or coordinator, never their own (org_reset_console_step). */
export function canResetConsoleStep(actor: ConsoleRole, target: Pick<StaffMember, "role" | "status" | "userId">, actorUserId: string | null): boolean {
  return actor === "owner" && target.status === "active" && target.userId !== actorUserId && (target.role === "manager" || target.role === "coordinator");
}

/** Only an owner may remove an owner's seat (org_remove_family_seat). */
export const canRemoveFamilySeat = (actor: ConsoleRole, target: Pick<StaffMember, "role">): boolean => actor === "owner" || (actor === "manager" && target.role !== "owner");

const CODE_LENGTH = 4;
export const memberCode = (memberId: string): string => memberId.slice(0, CODE_LENGTH).toUpperCase();
