import { describe, expect, it } from "vitest";
import { facilityDemand } from "../lib/suggest/demand";
import type { Plan } from "../lib/suggest/plan";
import { recheck } from "../lib/suggest/recheck";
import { factsOf } from "../lib/suggest/solver";
import type { Member, RosterInputs, Shift, Slot } from "../lib/suggest/types";

const HOUR = 3_600_000;
/** Hours after Monday 8 March 2027, 00:00 in Istanbul. */
const at = (hour: number) => Date.parse("2027-03-08T00:00:00+03:00") + hour * HOUR;
const member: Member = { memberId: "m1", userId: "u1", name: "Elif", teamIds: [], unitIds: ["un"], patientIds: ["p"], absences: [] };
const inputs = (over: Partial<RosterInputs> = {}): RosterInputs => ({
  mode: "home", weekStart: "2027-03-08", timeZone: "Europe/Istanbul", settings: { minRestHours: 11, weeklyHoursHigh: 45, nightRatioHigh: 0.4 },
  staff: [member], patients: [{ id: "p", groupId: "g", name: "Ayşe", areaLabel: "Moda", teamIds: [] }, { id: "q", groupId: "h", name: "Ali", areaLabel: "Moda", teamIds: [] }],
  units: [{ id: "un", name: "Kat 1", ratioLimit: null, residents: 0 }], templates: [], shifts: [], ...over,
});
const slot: Slot = { id: "s", targetId: "p", day: "2027-03-08", start: at(9), end: at(13), templateId: null };
const plan: Plan = { inputs: inputs(), slots: [slot], recorded: [], picks: { s: "m1" }, failed: {} };
const shift = (over: Partial<Shift>): Shift => ({ id: "x", memberId: "m1", patientId: "q", unitId: null, start: at(9), end: at(13), ...over });
const codes = (fresh: RosterInputs, now = at(0)) => recheck(plan, fresh, now).changes.map((change) => change.code);

describe("checking a draft again before it is published", () => {
  it("finds nothing when nothing changed", () => {
    expect(codes(inputs())).toEqual([]);
  });

  it("names each thing that changed and takes it out of the draft", () => {
    expect(codes(inputs({ staff: [{ ...member, absences: [{ from: "2027-03-08", to: "2027-03-08" }] }] }))).toEqual(["absent"]);
    expect(codes(inputs({ staff: [] }))).toEqual(["notAssigned"]);
    expect(codes(inputs({ shifts: [shift({})] }))).toEqual(["overlap"]);
    expect(codes(inputs({ shifts: [shift({ start: at(24), end: at(24 + 16) }), shift({ start: at(48), end: at(64) }), shift({ start: at(72), end: at(87) })] }))).toEqual(["weekly"]);
    expect(codes(inputs({ shifts: [shift({ memberId: "m2", patientId: "p" })] }))).toEqual(["covered"]);
    expect(codes(inputs(), at(10))).toEqual(["started"]);
    expect(codes(inputs({ shifts: [shift({ start: at(15), end: at(17) })] }))).toEqual(["shortRest"]);
    expect(recheck(plan, inputs({ shifts: [shift({})] }), at(0)).plan.picks.s).toBeNull();
    expect(recheck(plan, inputs(), at(10)).plan.slots).toHaveLength(0);
  });
});

describe("what already covers a place", () => {
  const templates = [{ id: "d", name: "Gündüz", startTime: "08:00", durationMin: 480 }, { id: "e", name: "Akşam", startTime: "16:00", durationMin: 480 }];
  const open = (start: number, end: number) =>
    facilityDemand(inputs({ mode: "facility", templates, shifts: [shift({ patientId: null, unitId: "un", start, end })] }), "un", { d: 1, e: 1 }, at(-24)).slots
      .filter((item) => item.day === "2027-03-08").map((item) => item.templateId);

  it("counts a shift that covers most of a template, a long one for both", () => {
    expect(open(at(9), at(17))).toEqual(["e"]);
    expect(open(at(8), at(24))).toEqual([]);
    expect(open(at(13), at(17))).toEqual(["d", "e"]);
  });
});

describe("same area the same day", () => {
  it("compares local days, not a day either way", () => {
    const area = (start: number) => factsOf(inputs(), member, [{ start, end: start + HOUR, patientId: "q", unitId: null }], slot).area;
    expect(area(at(-4))).toBeNull();
    expect(area(at(26))).toBeNull();
    expect(area(at(1))).toBe("Moda");
  });
});
