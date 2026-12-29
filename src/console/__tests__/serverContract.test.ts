import { describe, expect, it } from "vitest";
import en from "../../i18n/locales/en/console.json";
import tr from "../../i18n/locales/tr/console.json";
import { DETAIL_KEYS, VIEW_KINDS } from "../lib/auditModel";
import { ORG_ERROR_CODES } from "../services/errors";
import { ALERT_KINDS, AUDIT_ACTIONS, FACILITY_ALERT_KINDS, FACILITY_AUDIT_ACTIONS } from "../types/org";

/** The enterprise migrations of the app repository beside this one; a checkout without it skips the comparison.
 * 20270115–17 are the app's own features (password check, baby timer, referral): the console never calls them. */
const FILES = import.meta.glob<string>(["../../../../premuri/supabase/migrations/2027011*.sql", "../../../../premuri/supabase/migrations/20270120000001_*.sql", "!../../../../premuri/supabase/migrations/2027011[567]*.sql"], { query: "?raw", import: "default", eager: true });
const sql = Object.keys(FILES).sort().map((path) => FILES[path]?.replace(/--.*$/gm, "") ?? "").join("\n");

/** The console AI core replaces the access log list once more ('ai_use'), after the care home files. */
const AI_FILES = import.meta.glob<string>("../../../../premuri/supabase/migrations/20270211000001_*.sql", { query: "?raw", import: "default", eager: true });
const aiSql = Object.values(AI_FILES).join("\n").replace(/--.*$/gm, "");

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
    expect(Object.keys(texts.alerts.source).sort()).toEqual([...ALERT_KINDS].sort());
    expect(Object.keys(texts.alerts.started).sort()).toEqual([...ALERT_KINDS].sort());
    expect(Object.keys(texts.alerts.kind).sort()).toEqual([...FACILITY_ALERT_KINDS].sort());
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
    /* The care home files (20270201*) replace the list once more; a checkout without them has the list before that. */
    const list = [...`${sql}\n${facilitySql}\n${aiSql}`.matchAll(/check \(action in \(([^)]+)\)/g)].at(-1)?.[1] ?? "";
    const expected = facilitySql === "" ? AUDIT_ACTIONS.filter((action) => !(FACILITY_AUDIT_ACTIONS as readonly string[]).includes(action)) : [...AUDIT_ACTIONS];
    expect([...list.matchAll(/'(\w+)'/g)].map((match) => match[1]).sort()).toEqual(expected.sort());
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

/* ---- Care-home (facility) mode: the 20270201* migrations against `services/facility` ---- */
import { FACILITY_ERROR_CODES } from "../services/facility/call";
import { defaultCapabilities } from "../lib/facility/staff";
import { ALERT_PRIORITY } from "../lib/alertsModel";
import { OPENABLE_MODULES } from "../lib/facility/profile";
import { CAPABILITIES, CARE_PROFILES, CLINICAL_TITLES, FACILITY_KINDS, FAMILY_VIEWS, OVERRIDE_MODULES, SERVICE_TYPES } from "../types/facility";
import { MAR_MAX_DAYS } from "../lib/facility/mar";
import { BOOK_CSV_COLUMNS, MAR_CSV_COLUMNS, MAR_CSV_KINDS } from "../lib/facility/medCsv";
import { ROUND_ALERT_STATUSES, ROUND_COUNT_KEYS, ROUND_DAY_REACH } from "../types/facilityRounds";
import { BOOK_PAGE_SIZE } from "../services/facility/controlled";
import { ORDERS_PAGE_SIZE } from "../services/facility/orders";
import { ADMIN_MODES, BOOK_KINDS, HANDOVER_AUTO_KINDS, HANDOVER_CATEGORIES, MAR_TOTAL_KEYS, ORDER_FILTERS, ORDER_ROUTES, ORDER_STATUSES, SLOT_STATES } from "../types/facilityMeds";

/* …0209000001: the console's own as-needed dose. */
const FACILITY_FILES = import.meta.glob<string>(["../../../../premuri/supabase/migrations/20270201*.sql", "../../../../premuri/supabase/migrations/20270209000001_*.sql"], { query: "?raw", import: "default", eager: true });
const facilitySql = Object.keys(FACILITY_FILES).sort().map((path) => FACILITY_FILES[path]?.replace(/--.*$/gm, "") ?? "").join("\n");
const SERVICES = import.meta.glob<string>("../services/facility/*.ts", { query: "?raw", import: "default", eager: true });
const serviceCode = Object.values(SERVICES).join("\n");
/* Every source file of the console but its tests: who imports what. */
const CONSOLE_CODE = import.meta.glob<string>(["../**/*.{ts,tsx}", "!../__tests__/**"], { query: "?raw", import: "default", eager: true });

/**
 * Older functions the facility services also call and the facility files do not define. None today: `org_log_export`
 * is redefined by 20270201000013 (the kind `duty_sessions`), so its parameters are checked here like the rest.
 */
const OLDER_RPCS: readonly string[] = [];
/** Raised by the facility migrations only where the console never goes. */
const FACILITY_NOT_FOR_CONSOLE: readonly string[] = [
  ...Object.values(NOT_FOR_CONSOLE).flat(),
  /* 20270201000018 copies the bodies of the app's own dose functions (give / decline) to add the family gate: mobile only. */
  "INVALID_SLOT", "TOO_MANY",
  /* 20270201000026 (§8c): staff record a dose only from the round; raised by the app's own dose functions, which the console never calls. */
  "FACILITY_ROUND_ONLY",
];

/** `.rpc("name", { p_a: …, p_b: … })` → name and the parameter names handed over (top level of the object only). */
function rpcCalls(code: string): { name: string; params: string[] }[] {
  return [...code.matchAll(/\.rpc\("(\w+)"/g)].map((match) => {
    const start = (match.index ?? 0) + match[0].length;
    let depth = 1;
    let end = start;
    while (end < code.length && depth > 0) {
      const char = code[end];
      if (char === "(" || char === "{" || char === "[") depth += 1;
      if (char === ")" || char === "}" || char === "]") depth -= 1;
      end += 1;
    }
    return { name: match[1] ?? "", params: [...new Set([...code.slice(start, end).matchAll(/\b(p_\w+)\s*:/g)].map((found) => found[1] ?? ""))] };
  });
}
/** The latest definition of a function: every parameter, and the ones without a default. */
function sqlParams(name: string): { all: string[]; required: string[] } | null {
  const found = [...facilitySql.matchAll(new RegExp(`create (?:or replace )?function public\\.${name}\\s*\\(([\\s\\S]*?)\\)\\s*returns`, "gi"))].at(-1);
  if (!found) return null;
  const parts = (found[1] ?? "").split(",").map((part) => part.trim()).filter((part) => /^p_\w+/.test(part));
  const nameOf = (part: string) => /^(p_\w+)/.exec(part)?.[1] ?? "";
  return { all: parts.map(nameOf), required: parts.filter((part) => !/\bdefault\b/i.test(part)).map(nameOf) };
}

describe("facility texts", () => {
  it.each([["tr", tr], ["en", en]] as const)("%s has a text for every facility error code", (_lang, texts) => {
    expect(Object.keys(texts.facility.errors).sort()).toEqual([...FACILITY_ERROR_CODES].sort());
  });
  it("keeps the facility codes out of the shared list, but for the one the home-care shift write raises too", () => {
    /* 20270201000016: `org_shifts` (shared `run`, shared texts) answers it for a facility resident. The facility calls keep their own text. */
    expect(FACILITY_ERROR_CODES.filter((code) => (ORG_ERROR_CODES as readonly string[]).includes(code))).toEqual(["ORG_FACILITY_UNIT_MANAGED"]);
  });
});

describe.skipIf(facilitySql === "")("the facility services against the 20270201 migrations", () => {
  const calls = rpcCalls(serviceCode);

  it("calls only functions that exist, with the parameter names of the server", () => {
    expect(calls.length).toBeGreaterThan(20);
    const faults = calls.filter((call) => !OLDER_RPCS.includes(call.name)).flatMap((call) => {
      const server = sqlParams(call.name);
      if (!server) return [`${call.name}: not in the migrations`];
      const unknown = call.params.filter((param) => !server.all.includes(param));
      const missing = server.required.filter((param) => !call.params.includes(param));
      return [...unknown.map((param) => `${call.name}: ${param} is not a parameter`), ...missing.map((param) => `${call.name}: ${param} is required`)];
    });
    expect(faults).toEqual([]);
  });

  it("reads only tables that exist there or in the older migrations", () => {
    const tables = [...new Set([...serviceCode.matchAll(/\.from\("(\w+)"\)/g)].map((match) => match[1] ?? ""))];
    expect(tables.length).toBeGreaterThan(8);
    const everything = `${sql}\n${facilitySql}`;
    expect(tables.filter((table) => !new RegExp(`create table (?:if not exists )?public\\.${table}\\b`, "i").test(everything))).toEqual([]);
  });

  it("knows every error code the facility migrations raise", () => {
    const raised = [...new Set([...facilitySql.matchAll(/message = '([A-Z_]+)'/g)].map((match) => match[1] ?? ""))];
    expect(raised.length).toBeGreaterThan(15);
    const known = new Set<string>([...ORG_ERROR_CODES, ...FACILITY_ERROR_CODES, ...FACILITY_NOT_FOR_CONSOLE]);
    expect(raised.filter((code) => !known.has(code))).toEqual([]);
  });

  it("mirrors the default capabilities of a clinical title", () => {
    const body = /function public\.org_default_capabilities\s*\([\s\S]*?\$\$([\s\S]*?)\$\$/i.exec(facilitySql)?.[1] ?? "";
    expect(body).not.toBe("");
    const healthTitles = [...(/p_title in \(([^)]+)\)/i.exec(body)?.[1] ?? "").matchAll(/'(\w+)'/g)].map((match) => match[1] ?? "");
    expect(healthTitles.length).toBeGreaterThan(0);
    /* The function answers by position: one column per capability, in the order of CAPABILITIES. */
    const columns = (/select ([^\n]+)\n/i.exec(body)?.[1] ?? "").split(",").map((part) => part.trim());
    expect(columns).toHaveLength(CAPABILITIES.length);
    for (const title of CLINICAL_TITLES) {
      const isHealth = healthTitles.includes(title);
      const mine = defaultCapabilities(title);
      CAPABILITIES.forEach((key, index) => expect(mine[key], `${title}.${key}`).toBe(columns[index] === "false" ? false : isHealth));
    }
  });

  /* ---- 20270201000008, …13 and …14: what the console wired after the first slice ---- */
  const body = (name: string): string => [...facilitySql.matchAll(new RegExp(`create (?:or replace )?function public\\.${name}\\s*\\([\\s\\S]*?\\$\\$([\\s\\S]*?)\\$\\$`, "gi"))].at(-1)?.[1] ?? "";
  const quoted = (text: string): string[] => [...text.matchAll(/'(\w+)'/g)].map((match) => match[1] ?? "");

  it("asks for the duty CSV with a kind the server accepts in facility mode", () => {
    expect(serviceCode).toMatch(/rpc\("org_log_export", \{ p_org_id: orgId, p_kind: "duty_sessions", p_count: count \}\)/);
    expect(body("org_log_export")).toMatch(/p_kind = 'duty_sessions'[\s\S]*?org_facility_enabled\(\)[\s\S]*?facility_mode_from <= now\(\)/);
  });

  it("reads the shifts nobody started by the columns the function returns", () => {
    const returns = /function public\.org_duty_missed_shifts\s*\([^)]*\)\s*returns table \(([^)]+)\)/i.exec(facilitySql)?.[1] ?? "";
    expect(returns.split(",").map((part) => part.trim().split(" ")[0])).toEqual(["shift_id", "unit_id", "caregiver_user_id", "starts_at", "ends_at"]);
    for (const column of ["shift_id", "unit_id", "caregiver_user_id", "starts_at", "ends_at"]) expect(SERVICES["../services/facility/duty.ts"]).toContain(`r.${column}`);
  });

  it("keeps a unit's care level when nothing is sent and clears it with an empty text", () => {
    expect(body("org_unit_save")).toMatch(/when p_default_care_level is null then u\.default_care_level\s+else nullif\(btrim\(p_default_care_level\), ''\)/);
  });

  it("sends only patch keys the two update functions accept", () => {
    const keysOf = (name: string): string[] => quoted(/c_keys constant text\[\] := array\[([^\]]+)\]/.exec(body(name))?.[1] ?? "");
    const sent = (type: string): string[] => [...(new RegExp(`export interface ${type} \\{([^}]+)\\}`).exec(serviceCode)?.[1] ?? "").matchAll(/(\w+)\?:/g)].map((match) => match[1] ?? "");
    expect(sent("FacilityPatch").sort()).toEqual(keysOf("org_facility_update").sort());
    /* Since 20270201000015 the family gate is live: the patch type carries every key of the function. */
    expect(sent("ResidentPatch").sort()).toEqual(keysOf("org_resident_update").sort());
  });

  it("knows the words of the 20270201000014 columns it reads", () => {
    const listOf = (column: string): string[] => quoted(new RegExp(`check \\(${column} in \\(([^)]+)\\)`).exec(facilitySql.slice(facilitySql.indexOf("add column kind text")))?.[1] ?? "");
    expect(listOf("kind").sort()).toEqual([...FACILITY_KINDS].sort());
    expect(listOf("service_type").sort()).toEqual([...SERVICE_TYPES].sort());
    expect(listOf("care_profile").sort()).toEqual([...CARE_PROFILES].sort());
    for (const column of ["module_overrides", "seen_deadline", "night_check_time", "ratio_limit", "wander_risk", "notify_family_on_sos"]) expect(facilitySql).toMatch(new RegExp(`add column ${column} `));
  });

  it("offers exactly the modules a facility may open for a profile", () => {
    const table = body("facility_profile_modules");
    for (const profile of CARE_PROFILES) {
      const cells = new RegExp(`when '${profile}' then jsonb_build_object\\(([\\s\\S]*?)\\)\\s*(?:when|end)`).exec(table)?.[1] ?? "";
      const values = new Map([...cells.matchAll(/'(\w+)', '(\w+)'/g)].map((match) => [match[1] ?? "", match[2] ?? ""]));
      expect(values.size, profile).toBeGreaterThan(10);
      expect([...OPENABLE_MODULES[profile]].sort(), profile).toEqual(OVERRIDE_MODULES.filter((module) => ["off", "optional"].includes(values.get(module) ?? "")).sort());
    }
    expect(quoted(/m\.key not in \(([^)]+)\)/.exec(body("facility_module_overrides_valid"))?.[1] ?? "").sort()).toEqual([...OVERRIDE_MODULES].sort());
  });

  it("knows exactly the alert kinds of the CHECK list, in the server's order of priority", () => {
    const kinds = quoted(/org_alerts_kind_check check \(kind in \(([^)]+)\)/.exec(facilitySql)?.[1] ?? "");
    expect(kinds.sort()).toEqual([...ALERT_KINDS].sort());
    const priority = body("org_alert_priority");
    const server = new Map([...priority.matchAll(/when '(\w+)' then (\d+)/g)].map((match) => [match[1] ?? "", Number(match[2])]));
    /* An incident is 90 when severe and 45 otherwise; the console reads no severity. */
    expect(/when 'incident_open' then case when [^\n]+ then 90 else 45 end/.test(priority)).toBe(true);
    expect({ ...Object.fromEntries(server), incident_open: 45 }).toEqual(ALERT_PRIORITY);
  });

  /* ---- 20270201000015 (family gate), …16 (home care against the facility), …17 (board, mobile only) ---- */
  const COMPONENTS = import.meta.glob<string>(["../components/**/*.tsx", "../routes/**/*.tsx"], { query: "?raw", import: "default", eager: true });
  const SHARED_SERVICES = import.meta.glob<string>(["../services/alerts.ts", "../services/shifts.ts"], { query: "?raw", import: "default", eager: true });
  const known = (code: string): boolean => (ORG_ERROR_CODES as readonly string[]).includes(code);
  const raisedBy = (name: string): string[] => [...new Set([...body(name).matchAll(/message = '([A-Z_]+)'/g)].map((match) => match[1] ?? ""))];

  it("offers exactly the family levels of the column, for owner and manager, after the consent", () => {
    const levels = quoted([...facilitySql.matchAll(/check \(family_view in \(([^)]+)\)/g)].at(-1)?.[1] ?? "");
    expect(levels.sort()).toEqual([...FAMILY_VIEWS].sort());
    const update = body("org_resident_update");
    const familyKeys = ["family_view", "checkin_enabled"];
    const refused = quoted(/v_role = 'coordinator' and v_keys && array\[([^\]]+)\][\s\S]*?message = 'NOT_ALLOWED'/.exec(update)?.[1] ?? "");
    expect(familyKeys.filter((key) => !refused.includes(key))).toEqual([]);
    const waits = quoted(/v_keys && array\[([^\]]+)\] and not exists \([\s\S]*?status = 'granted'\) then\s+raise exception using errcode = 'P0001', message = 'ORG_CONSENT_REQUIRED'/.exec(update)?.[1] ?? "");
    expect(familyKeys.filter((key) => !waits.includes(key))).toEqual([]);
    expect(known("ORG_CONSENT_REQUIRED") && known("NOT_ALLOWED")).toBe(true);
    expect(update).toMatch(/v_keys && array\['family_view'\] then 'family_view_change'/);
    expect(AUDIT_ACTIONS).toContain("family_view_change");
  });

  it("describes the levels as the family gate reads them: only `full` opens the records, nothing lets the family write", () => {
    const gate = body("org_family_closed_groups");
    expect(gate).toMatch(/p_write or coalesce\(r\.family_view, 'summary'\) <> 'full'/);
    /* No daily summary on the server yet: the text of `summary` says so. The day it exists, change the text. */
    expect(tr.facility.family.view.summaryHint).toMatch(/Günlük özet açıksa/);
    expect(en.facility.family.view.summaryHint).toMatch(/If the daily summary is on/);
  });

  it("opens the missed check-in alert of a resident only with the switch on", () => {
    expect(facilitySql).toMatch(/org_group_facility\(new\.group_id\) is not null and not exists \([\s\S]*?r\.checkin_enabled\s*\) then\s+return null;[\s\S]*?org_open_alert\(new\.group_id, 'checkin_missed'/);
    expect(ALERT_KINDS).toContain("checkin_missed");
  });

  it("keeps `notify_family_on_sos` off the screens while no function reads it", () => {
    /* The day a function other than the update reads the column, this fails: give the switch back then. */
    const readers = [...facilitySql.matchAll(/create (?:or replace )?function public\.(\w+)\s*\([\s\S]*?\$\$([\s\S]*?)\$\$/gi)].filter((match) => (match[2] ?? "").includes("notify_family_on_sos")).map((match) => match[1]);
    expect([...new Set(readers)]).toEqual(["org_resident_update"]);
    expect(Object.keys(COMPONENTS).length).toBeGreaterThan(50);
    expect(Object.entries(COMPONENTS).filter(([, code]) => /notify_family_on_sos\s*:|notifyFamilyOnSos|care\.notifyFamily/.test(code)).map(([path]) => path)).toEqual([]);
    /* The service stays tolerant: the key is still a valid patch key and the column is still parsed. */
    expect(serviceCode).toMatch(/notify_family_on_sos\?: boolean/);
  });

  it("has a shared text for both refusals of a home-visit shift", () => {
    const raised = raisedBy("org_assert_home_shift");
    expect(raised.sort()).toEqual(["ORG_FACILITY_UNIT_MANAGED", "ORG_SHIFT_OVERLAP"]);
    expect(raised.filter((code) => !known(code))).toEqual([]);
    expect(body("guard_org_shift")).toMatch(/org_assert_home_shift\(/);
    expect(raisedBy("guard_org_shift").filter((code) => !known(code))).toEqual([]);
    /* The shift screens write the table directly: the trigger's answer goes through the shared mapper. */
    expect(SHARED_SERVICES["../services/shifts.ts"]).toMatch(/\.from\("org_shifts"\)/);
    expect(SHARED_SERVICES["../services/shifts.ts"]).not.toMatch(/runFacility/);
  });

  it("answers NOT_FOUND for a unit alert outside the caller's units, with the parameter the console sends", () => {
    for (const name of ["acknowledge_org_alert", "resolve_org_alert"]) {
      expect(body(name), name).toMatch(/v_alert\.unit_id is not null and not public\.org_console_unit_scope\(v_alert\.org_id, v_alert\.unit_id\) then\s+raise exception using errcode = 'P0001', message = 'NOT_FOUND'/);
      expect(raisedBy(name).filter((code) => !known(code)), name).toEqual([]);
      expect(sqlParams(name)?.all, name).toEqual(["p_alert_id"]);
      expect(SHARED_SERVICES["../services/alerts.ts"]).toContain(`.rpc("${name}", { p_alert_id: alertId })`);
    }
  });

  it("leaves the unit board and the reasoned opening to the app (20270201000017)", () => {
    expect(sqlParams("facility_unit_board")?.all).toEqual(["p_unit_id"]);
    /* Since Faz B the console calls the `facility_*` functions the contract opens to a console role (§11.1, §11.5, §11.6), and no other. */
    expect([...new Set(calls.map((call) => call.name).filter((name) => /^facility_/.test(name)))].sort()).toEqual(FAZ_B_CONSOLE_WRITES);
  });

  /* ---- Faz B: 20270201000019–…25 (orders, dose records, resident tokens, round, handover, checks, console reads) ---- */
  /* Gaps plan 2B (20270201000043–…47) adds the five switch setters of §13.0. */
  const FAZ_B_CONSOLE_WRITES = ["facility_console_give_prn", "facility_handover_data", "facility_order_save", "facility_order_set_mode", "facility_order_set_status", "facility_order_verify", "facility_resident_token", "facility_set_assessments", "facility_set_care_gap", "facility_set_care_plan_approval", "facility_set_family_summary", "facility_set_incident_family_notify", "facility_set_resident_scan", "facility_set_visitor_desk"];
  const FAZ_B_READS = ["org_facility_controlled_book", "org_facility_controlled_meds", "org_facility_mar", "org_facility_med_orders", "org_facility_round_status", "org_facility_scan_tokens"];
  const lastArray = (name: string, constant: string): string[] => quoted([...body(name).matchAll(new RegExp(`${constant} constant text\\[\\] := array\\[([^\\]]+)\\]`, "g"))].at(-1)?.[1] ?? "");

  it("calls the five console reads of 20270201000025 and the round status of …28, and has a text for every code of §11.9", () => {
    const names = calls.map((call) => call.name);
    expect(FAZ_B_READS.filter((name) => !names.includes(name))).toEqual([]);
    const seven = ["ORDER_SELF_NOT_ALLOWED", "DOSE_SLOT_ALREADY_RESOLVED", "DOSE_VOID_EXPIRED", "DOSE_VOID_NOT_OWNER", "DOSE_VOID_CONTROLLED", "RESIDENT_MISMATCH", "WITNESS_INVALID"];
    expect(seven.filter((code) => !(FACILITY_ERROR_CODES as readonly string[]).includes(code))).toEqual([]);
    expect(seven.filter((code) => !facilitySql.includes(`message = '${code}'`))).toEqual([]);
    /* What the reads and the order functions raise is either one of those or has a shared text. */
    for (const name of [...FAZ_B_READS, ...FAZ_B_CONSOLE_WRITES]) {
      expect(raisedBy(name).filter((code) => !known(code) && !(FACILITY_ERROR_CODES as readonly string[]).includes(code)), name).toEqual([]);
    }
    expect(known("ORG_CONSENT_REQUIRED") && known("ORG_DEMO_READ_ONLY") && known("INVALID_INPUT") && known("NOT_ALLOWED")).toBe(true);
  });

  it("sends exactly the order keys, statuses, modes, routes and filters the server accepts", () => {
    const sent = [.../p_order: \{([\s\S]*?)\}/.exec(SERVICES["../services/facility/orders.ts"] ?? "")?.[1]?.matchAll(/\b([a-z_]+):/g) ?? []].map((match) => match[1] ?? "");
    expect(sent).toHaveLength(12);
    expect(sent.sort()).toEqual(lastArray("facility_order_save", "c_keys").sort());
    const table = /create table (?:if not exists )?public\.org_medication_orders\s*\(([\s\S]*?)\n\);/.exec(facilitySql)?.[1] ?? "";
    expect(quoted(/status in \(([^)]+)\)/.exec(table)?.[1] ?? "").sort()).toEqual([...ORDER_STATUSES].sort());
    expect(quoted(/admin_mode in \(([^)]+)\)/.exec(table)?.[1] ?? "").sort()).toEqual([...ADMIN_MODES].sort());
    expect(quoted(/route in \(([^)]+)\)/.exec(table)?.[1] ?? "").sort()).toEqual([...ORDER_ROUTES].sort());
    expect(lastArray("org_facility_med_orders", "c_filters").sort()).toEqual([...ORDER_FILTERS].sort());
  });

  it("asks for at most the rows and days the reads allow, and for the tokens only from the print view", () => {
    expect(ORDERS_PAGE_SIZE).toBeLessThanOrEqual(200);
    expect(BOOK_PAGE_SIZE).toBeLessThanOrEqual(200);
    expect(MAR_MAX_DAYS).toBe(31);
    expect(body("org_facility_mar")).toMatch(/c_max_days constant int := 31;[\s\S]*p_to - p_from >= c_max_days or p_to > v_today \+ 1/);
    /* The print call (`p_with_tokens: true`), the token of an answer and `facility_resident_token` live in one service file… */
    const TOKEN_FILE = "../services/facility/wristbandTokens.ts";
    const others = Object.entries(SERVICES).filter(([path]) => path !== TOKEN_FILE).map(([, code]) => code).join("\n");
    expect(others).toMatch(/p_with_tokens: false/);
    expect(others).not.toMatch(/p_with_tokens: true|\.token\b|facility_resident_token/);
    expect(SERVICES[TOKEN_FILE]).toMatch(/p_with_tokens: true/);
    /* …which keeps nothing: no storage, no log, no address. The QR holds the token alone (§11.11), so nothing is added to it. */
    expect(SERVICES[TOKEN_FILE]).not.toMatch(/localStorage|sessionStorage|console\.|location|history|document\./);
    expect(body("org_facility_scan_tokens")).toMatch(/scan_tokens_print/);
    /* Who reads a token: the print view's hook, and nothing else in the console. */
    const readers = Object.entries(CONSOLE_CODE).filter(([, code]) => /\b(fetchPrintBands|issueResidentToken)\b/.test(code)).map(([path]) => path).sort();
    expect(readers).toEqual(["../hooks/facility/usePrintBands.ts", TOKEN_FILE]);
    const viewers = Object.entries(CONSOLE_CODE).filter(([, code]) => /\b(usePrintBands|useIssueMissing)\(/.test(code)).map(([path]) => path).sort();
    expect(viewers).toEqual(["../components/facility/wristbands/WristbandPrint.tsx", "../hooks/facility/usePrintBands.ts"]);
    /* The view and the QR generator are fetched on demand: nothing imports them statically but the view's own files. */
    const eager = Object.entries(CONSOLE_CODE).filter(([path, code]) => !path.includes("/wristbands/") && /from "qrcode"|from "[^"]*\/WristbandPrint"/.test(code)).map(([path]) => path);
    expect(eager).toEqual([]);
    expect(CONSOLE_CODE["../routes/org/facility/WristbandsPage.tsx"]).toMatch(/lazy\(\(\) => import\("[^"]*\/WristbandPrint"\)\)/);
  });

  /* ---- 20270201000026–…29: round only doses, push claims, round status and names, handover client id ---- */
  it("asks the round status of 20270201000028 with the server's parameters, reads its keys and keeps to its day limit", () => {
    expect(sqlParams("org_facility_round_status")).toEqual({ all: ["p_facility_id", "p_unit_id", "p_day"], required: ["p_facility_id"] });
    expect(SERVICES["../services/facility/roundStatus.ts"]).toMatch(/\.rpc\("org_facility_round_status", \{ p_facility_id: facilityId, p_unit_id: unitId, p_day: day \}\)/);
    const status = body("org_facility_round_status");
    const answered = [...status.matchAll(/'([a-z_]+)',/g)].map((match) => match[1] ?? "");
    for (const key of [...ROUND_COUNT_KEYS, "round_time", "alert_status", "unit_id", "unit_name", "residents", "rounds", "day", "today", "timezone", "round_times", "round_grace_min", "units"]) expect(answered, key).toContain(key);
    /* Today ± 1 day, and nothing older (the residents are those who hold a bed of the unit now). */
    expect(ROUND_DAY_REACH).toBe(1);
    expect(status).toMatch(/v_day < v_today - 1 or v_day > v_today \+ 1 then\s+raise exception using errcode = 'P0001', message = 'INVALID_INPUT'/);
    /* Numbers only: one audit row of the list kind, and no name of a resident, a medication or a person. */
    expect(status).toMatch(/'view_dashboard'[\s\S]{0,120}'kind', 'round_status'/);
    expect(answered.filter((key) => /_name$|_by$|^display_name$|^org_patient_id$|^medication_id$/.test(key))).toEqual(["unit_name"]);
    expect(quoted(/status in \(([^)]+)\)/.exec(/create table (?:if not exists )?public\.org_alerts\s*\(([\s\S]*?)\n\);/.exec(`${sql}\n${facilitySql}`)?.[1] ?? "")?.[1] ?? "").sort()).toEqual([...ROUND_ALERT_STATUSES].sort());
    for (const texts of [tr, en]) {
      expect(Object.keys(texts.facility.meds.rounds.count).sort()).toEqual([...ROUND_COUNT_KEYS].sort());
      expect(Object.keys(texts.facility.meds.rounds.alert).sort()).toEqual([...ROUND_ALERT_STATUSES].sort());
    }
  });

  it("reads the names the console reads answer beside the user ids (profiles.full_name; null once the account is gone)", () => {
    const NAMES: Record<string, [file: string, fields: string[]]> = {
      org_facility_med_orders: ["../services/facility/orders.ts", ["entered_by_name", "verified_by_name"]],
      org_facility_controlled_meds: ["../services/facility/medParse.ts", ["counted_by_name", "witness_name"]],
      org_facility_controlled_book: ["../services/facility/controlled.ts", ["actor_name", "witness_name"]],
      org_facility_mar: ["../services/facility/marParse.ts", ["recorded_by_name", "witness_name", "given_by_name", "followup_by_name", "voided_by_name", "resolved_by_name"]],
      org_facility_scan_tokens: ["../services/facility/medReads.ts", ["issued_by_name"]],
    };
    for (const [name, [file, fields]] of Object.entries(NAMES)) {
      for (const field of fields) {
        expect(body(name).includes(`'${field}'`), `${name} answers ${field}`).toBe(true);
        expect(SERVICES[file]?.includes(`r.${field}`), `${file} reads ${field}`).toBe(true);
      }
    }
  });

  it("makes the medication CSV files in the browser, since the server has no export log for them (§11.10)", () => {
    /* The export log knows no medication kind; the day it does, the export must write it before the file is handed over. */
    expect(quoted(/p_kind not in \(([^)]+)\)/.exec(body("org_log_export"))?.[1] ?? "")).toEqual(["visits", "audit", "bulk_skipped", "staff_load"]);
    expect(facilitySql).not.toMatch(/'kind', '(mar|controlled_book)', 'format'/);
    for (const path of ["../lib/facility/medCsv.ts", "../components/facility/meds/MedExport.tsx"]) expect(CONSOLE_CODE[path]).not.toMatch(/\.rpc\(|getSupabase|org_log_export|fetch\(/);
    /* The file name holds the short internal id and dates; a name of a person never enters it. */
    expect(CONSOLE_CODE["../components/facility/meds/MedExport.tsx"]).not.toMatch(/save\(`[^`]*(displayName|residentName|fileSlug)/);
    for (const texts of [tr, en]) {
      expect(Object.keys(texts.facility.meds.csv.mar).sort()).toEqual([...MAR_CSV_COLUMNS].sort());
      expect(Object.keys(texts.facility.meds.csv.book).sort()).toEqual([...BOOK_CSV_COLUMNS].sort());
      expect(Object.keys(texts.facility.meds.csv.kind).sort()).toEqual([...MAR_CSV_KINDS].sort());
    }
  });

  it("knows the states, book kinds, void and conflict words of the chart and the register", () => {
    const mar = body("org_facility_mar");
    for (const state of SLOT_STATES) expect(mar.includes(`'${state}'`), state).toBe(true);
    for (const key of MAR_TOTAL_KEYS) expect(mar.includes(`'${key}'`), key).toBe(true);
    expect(quoted(/check \(kind in \(([^)]+)\)\)[\s\S]{0,400}?balance_after/.exec(facilitySql)?.[1] ?? "").sort()).toEqual([...BOOK_KINDS].sort());
    for (const texts of [tr, en]) {
      expect(Object.keys(texts.facility.meds.mar.state).sort()).toEqual([...SLOT_STATES].sort());
      expect(Object.keys(texts.facility.meds.mar.totals).filter((key) => key !== "title" && key !== "note").sort()).toEqual([...MAR_TOTAL_KEYS].sort());
      expect(Object.keys(texts.facility.meds.book.kind).sort()).toEqual([...BOOK_KINDS].sort());
      expect(Object.keys(texts.facility.meds.route).sort()).toEqual([...ORDER_ROUTES].sort());
      expect(Object.keys(texts.facility.meds.orders.filter).sort()).toEqual([...ORDER_FILTERS].sort());
      expect(Object.keys(texts.facility.meds.handover.category).sort()).toEqual([...HANDOVER_CATEGORIES].sort());
      expect(Object.keys(texts.facility.meds.handover.auto).sort()).toEqual([...HANDOVER_AUTO_KINDS].sort());
      /* The two worked-out states say so where they are named (the contract calls `missed` an estimate). */
      expect(texts.facility.meds.mar.derivedNote.length).toBeGreaterThan(40);
    }
    expect(tr.facility.meds.mar.state.missed).toMatch(/tahmini/);
    expect(en.facility.meds.mar.state.missed).toMatch(/estimate/);
  });

  it("labels the Faz B audit actions and alert kinds, with the server's priority", () => {
    const actions = ["round_view", "order_write", "order_verify", "dose_exception", "witness_confirm", "witness_decline", "controlled_count", "dose_void", "dose_conflict_resolve", "handover_ack"];
    const written = actions.filter((action) => new RegExp(`append_org_access_log\\([^;]*?'${action}'`).test(facilitySql));
    expect(written.filter((action) => !(AUDIT_ACTIONS as readonly string[]).includes(action))).toEqual([]);
    for (const kind of ["round_late", "witness_expired", "witness_declined", "count_mismatch"]) {
      expect(ALERT_KINDS, kind).toContain(kind);
      expect(ALERT_PRIORITY[kind as keyof typeof ALERT_PRIORITY], kind).toBeGreaterThan(0);
      expect(tr.alerts.kind[kind as keyof typeof tr.alerts.kind] && en.alerts.kind[kind as keyof typeof en.alerts.kind], kind).toBeTruthy();
    }
    /* The console reads write `view_dashboard` / `view_group` with a kind the audit page must be able to name. */
    const kinds = [...new Set([...facilitySql.matchAll(/'kind', '(med_orders|controlled_meds|controlled_book|mar|scan_tokens|scan_tokens_print)'/g)].map((match) => match[1] ?? ""))];
    expect(kinds.length).toBeGreaterThan(0);
  });
});
