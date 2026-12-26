import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { facilityCodeOf, setModeGoneListener } = await import("../services/facility/call");
const { fetchOverview, moveResident } = await import("../services/facility/residents");
const { setStaffCapabilities } = await import("../services/facility/staff");
const { parseRoundTimes, birthYearError, nameError, rangeError } = await import("../lib/facility/forms");
const { readMonday, weekDays, templateRange, templateHours, summarizeDays } = await import("../lib/facility/roster");
const { defaultCapabilities, effectiveCapabilities, sameCapabilities, changedCapabilities } = await import("../lib/facility/staff");
const { dutyLengthMs, marksOf, dutyCsvRows } = await import("../lib/facility/duty");
const { toCsv } = await import("../lib/csv");

beforeEach(() => {
  fake = createFake();
  setModeGoneListener(null);
});

describe("facility calls", () => {
  it("turns a facility code into its own text, without touching the shared list", async () => {
    fake.state.rpcs.org_resident_move = () => { throw new DbError("FACILITY_BED_OCCUPIED"); };
    const result = await moveResident("p-1", "b-1", "other");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatchObject({ code: "UNKNOWN", messageKey: "facility.errors.FACILITY_BED_OCCUPIED", dbCode: null });
    expect(facilityCodeOf(result.error)).toBe("FACILITY_BED_OCCUPIED");
  });

  it("keeps shared codes as they are", async () => {
    fake.state.rpcs.org_resident_move = () => { throw new DbError("ORG_DEMO_READ_ONLY"); };
    const result = await moveResident("p-1", "b-1", "other");
    expect(result.ok ? null : result.error.code).toBe("ORG_DEMO_READ_ONLY");
    expect(result.ok ? null : facilityCodeOf(result.error)).toBeNull();
  });

  it.each([["FACILITY_DISABLED", () => { throw new DbError("FACILITY_DISABLED"); }], ["a missing function", null]] as const)("reports the mode as gone on %s", async (_name, handler) => {
    const gone = vi.fn();
    setModeGoneListener(gone);
    if (handler) fake.state.rpcs.org_facility_overview = handler;
    expect((await fetchOverview("f1")).ok).toBe(false);
    expect(gone).toHaveBeenCalledTimes(1);
  });

  it("does not report the mode as gone on an ordinary refusal", async () => {
    const gone = vi.fn();
    setModeGoneListener(gone);
    fake.state.rpcs.org_facility_overview = () => { throw new DbError("NOT_ALLOWED"); };
    await fetchOverview("f1");
    expect(gone).not.toHaveBeenCalled();
  });

  it("sends null to go back to the title's defaults", async () => {
    fake.state.rpcs.org_staff_set_capabilities = () => ({ member_id: "m-1" });
    await setStaffCapabilities("m-1", null);
    expect(fake.callsOf("org_staff_set_capabilities")).toEqual([{ p_member_id: "m-1", p_capabilities: null }]);
  });
});

describe("forms", () => {
  it("reads round times as a sorted unique list or refuses", () => {
    expect(parseRoundTimes("20:00, 08:00 08:00;14:30")).toEqual(["08:00", "14:30", "20:00"]);
    expect(parseRoundTimes("")).toEqual([]);
    expect(parseRoundTimes("8:00")).toBeNull();
    expect(parseRoundTimes("24:00")).toBeNull();
  });
  it("accepts an empty or a plausible birth year only", () => {
    expect(birthYearError("", 2026)).toBeNull();
    expect(birthYearError("1944", 2026)).toBeNull();
    expect(birthYearError("2027", 2026)).not.toBeNull();
    expect(birthYearError("44", 2026)).not.toBeNull();
  });
  it("checks names and whole numbers", () => {
    expect(nameError("   ", 10)).toBe("required");
    expect(nameError("a".repeat(11), 10)).toBe("tooLong");
    expect(rangeError("1.5", 1, 8)).toBe("numberRange");
    expect(rangeError("8", 1, 8)).toBeNull();
  });
});

describe("roster", () => {
  const TZ = "Europe/Istanbul";
  it("accepts only a Monday as the week address", () => {
    expect(readMonday("2026-12-21")).toBe("2026-12-21");
    expect(readMonday("2026-12-22")).toBeNull();
    expect(readMonday("x")).toBeNull();
    expect(weekDays("2026-12-28").at(-1)).toBe("2027-01-03");
  });
  it("places a template on a day in the facility's time zone, over midnight too", () => {
    expect(templateRange("2026-12-22", { startTime: "22:00", durationMin: 600 }, TZ)).toEqual({ startsAt: "2026-12-22T19:00:00.000Z", endsAt: "2026-12-23T05:00:00.000Z" });
    expect(templateHours({ startTime: "22:00", durationMin: 600 })).toBe("22:00–08:00");
  });
  it("summarises a day: people, residents per person, health staff", () => {
    const shift = (id: string, userId: string, startsAt: string) => ({ id, unitId: "un-1", userId, nameOnRecord: null, templateId: null, startsAt, endsAt: startsAt, isLead: false });
    const shifts = [shift("1", "u-a", "2026-12-22T05:00:00Z"), shift("2", "u-b", "2026-12-22T05:00:00Z"), shift("3", "u-a", "2026-12-22T13:00:00Z")];
    const [monday, tuesday] = summarizeDays(["2026-12-21", "2026-12-22"], shifts, 9, (userId) => (userId === "u-b" ? "nurse" : "care_staff"), TZ);
    expect(monday).toMatchObject({ staff: 0, ratio: null, hasHealthStaff: false });
    expect(tuesday).toMatchObject({ staff: 2, ratio: 4.5, hasHealthStaff: true });
  });
});

describe("capabilities", () => {
  it("gives medication, witnessing and shift lead to nurses and health officers only", () => {
    expect(defaultCapabilities("nurse")).toEqual({ can_administer_meds: true, can_witness_controlled: true, can_edit_orders: false, can_approve_care_plan: false, can_lead_shift: true });
    expect(Object.values(defaultCapabilities("care_staff")).some(Boolean)).toBe(false);
    expect(Object.values(defaultCapabilities(null)).some(Boolean)).toBe(false);
  });
  it("prefers the person's own row and names what changed", () => {
    const own = { ...defaultCapabilities(null), can_lead_shift: true };
    expect(effectiveCapabilities({ memberId: "m", capabilities: own }, "nurse")).toEqual({ capabilities: own, isCustom: true });
    expect(effectiveCapabilities(undefined, "nurse")).toEqual({ capabilities: defaultCapabilities("nurse"), isCustom: false });
    expect(sameCapabilities(own, own)).toBe(true);
    expect(changedCapabilities(defaultCapabilities(null), own)).toEqual(["can_lead_shift"]);
  });
});

describe("duty", () => {
  const NOW = new Date("2026-12-22T10:00:00Z");
  const session = { id: "d", unitId: "un-1", userId: "u-a", nameOnRecord: "=cmd()", plannedStart: null, plannedEnd: null, startedAt: "2026-12-22T08:00:00Z", endedAt: null, isOffline: true, status: "auto_closed" as const };
  it("measures an open session until now and marks it", () => {
    expect(dutyLengthMs(session, NOW)).toBe(2 * 60 * 60 * 1000);
    expect(marksOf(session)).toEqual(["auto_closed", "offline"]);
  });
  it("hands no cell over as a formula", () => {
    const rows = dutyCsvRows([session], { header: [], name: (row) => row.nameOnRecord ?? "", unit: () => "1. Kat", dateTime: (iso) => iso, status: (row) => row.status, mark: (mark) => mark }, NOW);
    expect(rows[0]?.[6]).toBe(120);
    expect(toCsv(["a"], rows, ";")).not.toMatch(/(^|;)=cmd/m);
  });
});
