import { describe, expect, it } from "vitest";
import en from "../../i18n/locales/en/console.json";
import tr from "../../i18n/locales/tr/console.json";
import { DETAIL_KEYS, VIEW_KINDS } from "../lib/auditModel";
import { ORG_ERROR_CODES } from "../services/errors";
import { AUDIT_ACTIONS } from "../types/org";

/** The enterprise migrations of the app repository beside this one; a checkout without it skips the comparison.
 * 20270115–17 are the app's own features (password check, baby timer, referral): the console never calls them. */
const FILES = import.meta.glob<string>(["../../../../premuri/supabase/migrations/2027011*.sql", "../../../../premuri/supabase/migrations/20270120000001_*.sql", "!../../../../premuri/supabase/migrations/2027011[567]*.sql"], { query: "?raw", import: "default", eager: true });
const sql = Object.keys(FILES).sort().map((path) => FILES[path]?.replace(/--.*$/gm, "") ?? "").join("\n");

/** Raised only where the console never goes; a code that is neither here nor in ORG_ERROR_CODES fails the test. */
const NOT_FOR_CONSOLE: Record<string, readonly string[]> = {
  "respond_org_consent (mobile)": ["ORG_CONSENT_NOT_PENDING", "ORG_CONSENT_VERSION_MISMATCH"],
  "visits (mobile)": ["VISIT_ALREADY_OPEN", "VISIT_CLIENT_ID_REUSED", "VISIT_CLIENT_TIME_INVALID", "VISIT_NOT_ASSIGNED", "VISIT_NOT_OPEN"],
  "family groups and codes (mobile)": ["ALREADY_MEMBER", "INVITE_NOT_FOUND", "NOT_A_MEMBER", "NOT_OWNER", "ORG_STAFF_FAMILY_JOIN", "OWNER_CANNOT_LEAVE", "OWNER_CHANGE_FORBIDDEN", "PATIENT_IN_OTHER_GROUP", "PLAN_GROUP_REQUIRES_PLAN", "PLAN_LIMIT_GROUPS", "SOLO_FLIP_FORBIDDEN", "SOLO_GROUP", "SOLO_GROUP_EXISTS", "TOO_MANY_ATTEMPTS"],
  "what a patient may do in the app, and codes made there (mobile)": ["NOT_ADMIN", "NO_PATIENT"],
  "a patient joining a group with a code (mobile)": ["PATIENT_JOIN_OWNER_BLOCKED", "TRANSITION_NOT_FOUND"],
  "second step of the app (mobile, service role)": ["ORG_STEP_CONSOLE_ACCOUNT", "ORG_STEP_REQUIRED", "ORG_VIEW_INVALID", "ORG_VIEW_RATE_LIMIT"],
  "medical card link (mobile)": ["MEDICAL_CARD_CONSENT_REQUIRED", "MEDICAL_CARD_INVALID_TTL", "MEDICAL_CARD_LINK_LIMIT"],
  "org_appoint_owner (service role)": ["ORG_HAS_OWNER", "ORG_OWNER_ACCOUNT_NOT_FOUND"],
  "emergency contact quick start (mobile, service role)": ["MISSING_KEY"],
  "duty roster of a family group (mobile; 20270119000001 copies the old trigger body)": ["DUTY_DATE_OUT_OF_RANGE", "DUTY_NOT_AVAILABLE_SOLO", "DUTY_ROLE_NOT_ALLOWED"],
  "faults of the server itself": ["ORG_AUDIT_DETAIL_INVALID", "ORG_AUDIT_IMMUTABLE", "ORG_GROUP_INVALID"],
};

describe("texts for what the server can say", () => {
  it.each([["tr", tr], ["en", en]] as const)("%s has a text for every error code, audit action and detail", (_lang, texts) => {
    expect(Object.keys(texts.errors.org).sort()).toEqual([...ORG_ERROR_CODES].sort());
    expect(Object.keys(texts.audit.action).sort()).toEqual([...AUDIT_ACTIONS].sort());
    expect(Object.keys(texts.audit.detail).sort()).toEqual([...DETAIL_KEYS].sort());
    expect(Object.keys(texts.audit.kind).sort()).toEqual([...VIEW_KINDS].sort());
  });
});

describe.skipIf(sql === "")("the lists against the migrations", () => {
  it("knows every error code the console can receive", () => {
    const raised = [...new Set([...sql.matchAll(/message = '([A-Z_]+)'/g)].map((match) => match[1] ?? ""))];
    expect(raised.length).toBeGreaterThan(40);
    const known = new Set<string>([...ORG_ERROR_CODES, ...Object.values(NOT_FOR_CONSOLE).flat()]);
    expect(raised.filter((code) => !known.has(code))).toEqual([]);
  });

  it("knows exactly the audit actions of the latest CHECK list", () => {
    const list = [...sql.matchAll(/check \(action in \(([^)]+)\)/g)].at(-1)?.[1] ?? "";
    expect([...list.matchAll(/'(\w+)'/g)].map((match) => match[1]).sort()).toEqual([...AUDIT_ACTIONS].sort());
  });

  it("knows exactly the kinds of record the app can report", () => {
    const list = [...sql.matchAll(/c_kinds constant text\[\] := array\[([^\]]+)\]/g)].at(-1)?.[1] ?? "";
    expect([...list.matchAll(/'(\w+)'/g)].map((match) => match[1]).sort()).toEqual([...VIEW_KINDS].sort());
  });

  it("knows exactly the detail keys the server accepts", () => {
    const list = [...sql.matchAll(/c_keys constant text\[\] := array\[([^\]]+)\]/g)].at(-1)?.[1] ?? "";
    expect([...list.matchAll(/'(\w+)'/g)].map((match) => match[1]).sort()).toEqual([...DETAIL_KEYS].sort());
  });
});
