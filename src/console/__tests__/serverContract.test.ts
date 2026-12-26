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
    const list = [...`${sql}\n${facilitySql}`.matchAll(/check \(action in \(([^)]+)\)/g)].at(-1)?.[1] ?? "";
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

const FACILITY_FILES = import.meta.glob<string>("../../../../premuri/supabase/migrations/20270201*.sql", { query: "?raw", import: "default", eager: true });
const facilitySql = Object.keys(FACILITY_FILES).sort().map((path) => FACILITY_FILES[path]?.replace(/--.*$/gm, "") ?? "").join("\n");
const SERVICES = import.meta.glob<string>("../services/facility/*.ts", { query: "?raw", import: "default", eager: true });
const serviceCode = Object.values(SERVICES).join("\n");

/**
 * Older functions the facility services also call and the facility files do not define. None today: `org_log_export`
 * is redefined by 20270201000013 (the kind `duty_sessions`), so its parameters are checked here like the rest.
 */
const OLDER_RPCS: readonly string[] = [];
/** Raised by the facility migrations only where the console never goes. */
const FACILITY_NOT_FOR_CONSOLE: readonly string[] = Object.values(NOT_FOR_CONSOLE).flat();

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
    expect(facilitySql).not.toMatch(/family_daily_summary/);
    expect(tr.facility.family.view.summaryHint).toMatch(/henüz yayında değil/);
    expect(en.facility.family.view.summaryHint).toMatch(/isn't available yet/);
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
    expect(calls.map((call) => call.name).filter((name) => /^facility_/.test(name))).toEqual([]);
  });
});
