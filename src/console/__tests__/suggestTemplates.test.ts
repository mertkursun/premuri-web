import { describe, expect, it } from "vitest";
import { defaultCounts, facilityDemand } from "../lib/suggest/demand";
import { coverOnce, distinctTemplates, isCoveredBy } from "../lib/suggest/templates";
import type { RosterInputs, Shift, Template } from "../lib/suggest/types";

const HOUR = 3_600_000;
// Monday 2027-03-08; the organisation's clock is UTC here.
const MONDAY = Date.parse("2027-03-08T00:00:00Z");
const template = (id: string, name: string, startTime: string, hours: number): Template => ({ id, name, startTime, durationMin: hours * 60 });

const LIVE = [
  template("n2", "Gece (8 saat)", "00:00", 8), template("n1", "Gece", "00:00", 8),
  template("d1", "Gündüz", "08:00", 8), template("d2", "Gündüz (8 saat)", "08:00", 8),
  template("l", "Gündüz (12 saat)", "08:00", 12),
  template("e1", "Akşam", "16:00", 8), template("e2", "Akşam (8 saat)", "16:00", 8),
];

const inputs = (templates: Template[], shifts: Shift[] = []): RosterInputs => ({
  mode: "facility", weekStart: "2027-03-08", timeZone: "UTC",
  settings: { minRestHours: 11, weeklyHoursHigh: 45, nightRatioHigh: 0.4 },
  staff: [], patients: [], units: [{ id: "u", name: "Kat 1", ratioLimit: 8, residents: 6 }], templates, shifts,
});

/** The same shift on each day of the week before. */
const lastWeek = (startHour: number, hours: number, people = 1): Shift[] =>
  Array.from({ length: 7 * people }, (_, index) => {
    const start = MONDAY - 7 * 24 * HOUR + (index % 7) * 24 * HOUR + startHour * HOUR;
    return { id: `${startHour}+${hours}:${index}`, memberId: "m", patientId: null, unitId: "u", start, end: start + hours * HOUR };
  });

const counted = (world: RosterInputs) => Object.entries(defaultCounts(world, "u")).filter(([, count]) => count > 0).sort();

describe("default counts of overlapping templates", () => {
  it("offers an identical time range once, under the plainest name", () => {
    expect(distinctTemplates(LIVE).map((item) => item.id)).toEqual(["n1", "d1", "l", "e1"]);
  });

  it("asks for each hour of the day once: 21 places a week, not 49", () => {
    const world = inputs(LIVE);
    expect(counted(world)).toEqual([["d1", 1], ["e1", 1], ["n1", 1]]);
    expect(facilityDemand(world, "u", defaultCounts(world, "u"), MONDAY - HOUR).slots).toHaveLength(21);
  });

  it("does not depend on the order the templates arrive in", () => {
    expect(counted(inputs([...LIVE].reverse()))).toEqual(counted(inputs(LIVE)));
  });

  it("follows the shifts the unit really worked", () => {
    const templates = [...LIVE, template("x", "Gece (12 saat)", "20:00", 12)];
    const world = inputs(templates, [...lastWeek(8, 12, 2), ...lastWeek(20, 12)]);
    expect(counted(world)).toEqual([["l", 2], ["x", 1]]);
  });

  it("keeps shifts that only share a handover", () => {
    const world = inputs([template("a", "A", "07:00", 8.5), template("b", "B", "15:00", 8.5), template("c", "C", "23:00", 8.5)]);
    expect(counted(world)).toEqual([["a", 1], ["b", 1], ["c", 1]]);
  });

  it("leaves no hours open when every cover overlaps", () => {
    const world = inputs([template("a", "Sabah", "07:00", 8), template("b", "Akşam", "13:00", 8), template("c", "Gece", "21:00", 10)]);
    expect(counted(world)).toEqual([["a", 1], ["b", 1], ["c", 1]]);
  });

  it("lets one recorded long shift take its place without adding another", () => {
    const start = MONDAY + 8 * HOUR;
    const world = inputs(LIVE, [{ id: "s", memberId: "m", patientId: null, unitId: "u", start, end: start + 12 * HOUR }]);
    const demand = facilityDemand(world, "u", defaultCounts(world, "u"), MONDAY - HOUR);
    expect(demand.covered).toBe(1);
    expect(demand.slots).toHaveLength(20);
  });
});

describe("short templates", () => {
  const short = Array.from({ length: 48 }, (_, index) => template(`s${index}`, `S${index}`, `${String(Math.floor(index / 2)).padStart(2, "0")}:${index % 2 ? "30" : "00"}`, 1));

  it("searches many templates of an hour or less without trying every set", () => {
    expect(coverOnce(short, () => 0)).toHaveLength(48);
  }, 2000);

  it("is not covered by nothing", () => {
    expect(isCoveredBy(template("s", "S", "08:00", 1), [])).toBe(false);
    expect(isCoveredBy(template("s", "S", "08:00", 1), [template("d", "D", "08:00", 8)])).toBe(true);
  });
});
