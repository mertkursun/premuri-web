import { describe, expect, it } from "vitest";
import { defaultCounts, facilityDemand, homeDemand } from "../lib/suggest/demand";
import { flaggedRest, isAbsent, weeklyLimit, weekMs, weekBounds } from "../lib/suggest/rules";
import { busyOf, solve } from "../lib/suggest/solver";
import type { Picks, RosterInputs, Shift, Slot } from "../lib/suggest/types";

const HOUR = 3_600_000;
const WEEK = "2027-03-08";
const NOW = Date.parse("2027-03-01T00:00:00Z");

/** A small seeded generator: the same seed always builds the same organisation. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

function world(seed: number, mode: "home" | "facility"): RosterInputs {
  const next = random(seed);
  const int = (max: number) => Math.floor(next() * max);
  const targets = ["t0", "t1", "t2", "t3"];
  const staff = Array.from({ length: 2 + int(8) }, (_, index) => ({
    memberId: `m${index}`, userId: `u${index}`, name: `Person ${index}`, teamIds: [],
    patientIds: targets.filter(() => next() < 0.7), unitIds: targets.filter(() => next() < 0.7),
    absences: next() < 0.4 ? [{ from: `2027-03-${10 + int(3)}`, to: "2027-03-12" }] : [],
  }));
  const base = Date.parse("2027-02-28T21:00:00Z");
  const shifts: Shift[] = Array.from({ length: 30 + int(40) }, (_, index) => {
    const start = base + int(14 * 24) * HOUR;
    const target = next() < 0.8 ? targets[int(4)] ?? null : null;
    return { id: `s${index}`, memberId: `m${int(staff.length)}`, patientId: mode === "home" ? target : null, unitId: mode === "facility" ? target : null, start, end: start + (1 + int(12)) * HOUR };
  });
  return {
    mode, weekStart: WEEK, timeZone: "Europe/Istanbul", staff, shifts,
    settings: { minRestHours: 11, weeklyHoursHigh: int(2) ? 45 : 30, nightRatioHigh: 0.4 },
    patients: targets.map((id) => ({ id, groupId: `g-${id}`, name: id, areaLabel: null, teamIds: [] })),
    units: targets.map((id) => ({ id, name: id, ratioLimit: 10, residents: 18 })),
    templates: [
      { id: "day", name: "Day", startTime: "08:00", durationMin: 480 },
      { id: "late", name: "Late", startTime: "16:00", durationMin: 480 },
      { id: "night", name: "Night", startTime: "20:00", durationMin: 720 },
    ],
  };
}

/** Every hard rule, checked from outside the solver's own code path. */
function violations(inputs: RosterInputs, slots: readonly Slot[], picks: Picks): string[] {
  const found: string[] = [];
  slots.forEach((slot) => {
    const member = inputs.staff.find((item) => item.memberId === picks[slot.id]);
    if (!member) return;
    const assigned = inputs.mode === "home" ? member.patientIds : member.unitIds;
    if (!assigned.includes(slot.targetId)) found.push("assigned");
    if (isAbsent(member, slot, inputs.timeZone)) found.push("absent");
    if (slot.end - slot.start > 16 * HOUR) found.push("long");
    const others = busyOf(inputs, slots, picks, slot.id).get(member.memberId) ?? [];
    const dayOf = (at: number) => new Date(at + 3 * HOUR).toISOString().slice(0, 10);
    others.forEach((other) => {
      if (other.start < slot.end && slot.start < other.end) found.push("overlap");
      const gap = Math.max(slot.start - other.end, other.start - slot.end);
      if (gap >= 0 && gap < inputs.settings.minRestHours * HOUR && (inputs.mode === "facility" || dayOf(other.start) !== dayOf(slot.start))) found.push("rest");
    });
    const all = [...others, { ...slot, patientId: null, unitId: null }];
    if (weekMs(all, weekBounds(inputs)) > weeklyLimit(inputs) * HOUR) found.push("weekly");
  });
  return found;
}

describe("roster solver", () => {
  it.each(["home", "facility"] as const)("never breaks a hard rule (%s, 200 random weeks)", (mode) => {
    let filled = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const inputs = world(seed, mode);
      const demand = mode === "home"
        ? homeDemand(inputs, seed % 2 ? "lastWeek" : "pattern", { teamId: null, area: null }, NOW)
        : facilityDemand(inputs, "t0", defaultCounts(inputs, "t0"), NOW);
      const picks = solve(inputs, demand.slots);
      expect(violations(inputs, demand.slots, picks)).toEqual([]);
      expect(solve(inputs, demand.slots)).toEqual(picks);
      filled += Object.values(picks).filter(Boolean).length;
    }
    expect(filled).toBeGreaterThan(200);
  });

  it("keeps the hard weekly limit at 45 hours even when the organisation allows more", () => {
    expect(weeklyLimit({ ...world(1, "home"), settings: { minRestHours: 11, weeklyHoursHigh: 60, nightRatioHigh: 0.4 } })).toBe(45);
  });

  it("names the short rest the load page will flag, same day included", () => {
    const inputs = world(1, "home");
    const at = (hour: number) => Date.parse("2027-03-08T00:00:00Z") + hour * HOUR;
    const busy = [{ start: at(9), end: at(13), patientId: "t0", unitId: null }];
    expect(flaggedRest(inputs, busy, { start: at(14), end: at(18) })).toBe(1);
    expect(flaggedRest(inputs, busy, { start: at(33), end: at(37) })).toBeNull();
  });
});
