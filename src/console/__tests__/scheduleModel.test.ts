import { describe, expect, it } from "vitest";
import { planCopy } from "../lib/schedule/copyWeek";
import { checkDraft, draftSpan, toDraft, type ShiftDraft } from "../lib/schedule/draft";
import { nextCell, nextItem } from "../lib/schedule/gridNav";
import { createDayLabels } from "../lib/schedule/labels";
import { blockInfo, cellKey, findOverlap, groupByCell, indexAssignments, mondayOf, moveShift, refuseDrop, totalMs, weekDays } from "../lib/schedule/week";
import { localTime, offsetMinutes, utcLabel, zonedInstant } from "../lib/schedule/zoned";
import type { LiveShift, OrgVisit } from "../types/org";

const BERLIN = "Europe/Berlin";
const ISTANBUL = "Europe/Istanbul";
const HOUR = 3_600_000;
const shift = (id: string, startsAt: string, endsAt: string, over: Partial<LiveShift> = {}): LiveShift => ({ id, groupId: "g1", orgPatientId: "p1", caregiverUserId: "u1", caregiverName: null, startsAt, endsAt, note: null, ...over });
const assignments = indexAssignments(
  [{ groupId: "g1", memberId: "m1", role: "caregiver", joinedAt: null }, { groupId: "g2", memberId: "m1", role: "caregiver", joinedAt: null }, { groupId: "g1", memberId: "m2", role: "caregiver", joinedAt: null }],
  [{ memberId: "m1", userId: "u1", status: "active" }, { memberId: "m2", userId: "u2", status: "offboarded" }],
);

describe("zoned time", () => {
  it("turns wall-clock times into instants on both sides of a clock change", () => {
    expect(zonedInstant("2026-12-23", "09:00", ISTANBUL).toISOString()).toBe("2026-12-23T06:00:00.000Z");
    expect(zonedInstant("2026-03-28", "09:00", BERLIN).toISOString()).toBe("2026-03-28T08:00:00.000Z");
    expect(zonedInstant("2026-03-29", "09:00", BERLIN).toISOString()).toBe("2026-03-29T07:00:00.000Z");
    expect(zonedInstant("2026-10-25", "09:00", BERLIN).toISOString()).toBe("2026-10-25T08:00:00.000Z");
    expect(zonedInstant("2026-07-01", "09:00", "America/New_York").toISOString()).toBe("2026-07-01T13:00:00.000Z");
  });
  it("moves a time that does not exist forward and takes the first of a doubled time", () => {
    const skipped = zonedInstant("2026-03-29", "02:30", BERLIN);
    expect(localTime(skipped, BERLIN)).toBe("03:30");
    expect(zonedInstant("2026-10-25", "02:30", BERLIN).toISOString()).toBe("2026-10-25T00:30:00.000Z");
  });
  it("labels offsets", () => {
    expect(utcLabel(new Date("2026-12-23T00:00:00Z"), ISTANBUL)).toBe("UTC+3");
    expect(utcLabel(new Date("2026-07-01T00:00:00Z"), "America/St_Johns")).toBe("UTC-2:30");
    expect(offsetMinutes(new Date("2026-12-23T10:11:12Z"), "UTC")).toBe(0);
  });
});

describe("week", () => {
  it("starts on Monday and keeps calendar days", () => {
    expect([mondayOf("2026-12-23"), mondayOf("2026-12-21"), mondayOf("2026-12-27")]).toEqual(["2026-12-21", "2026-12-21", "2026-12-21"]);
    expect(weekDays("2026-12-28")).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
    expect(createDayLabels("tr").range("2026-12-21", "2026-12-27")).toBe("21–27 Aralık 2026");
  });
  it("puts a night shift on the local day it starts", () => {
    const night = shift("n", "2026-12-22T21:30:00Z", "2026-12-23T03:00:00Z");
    expect([...groupByCell([night], "patient", ISTANBUL).keys()]).toEqual(["g1|2026-12-23"]);
    expect([...groupByCell([night], "carer", "UTC").keys()]).toEqual(["u1|2026-12-22"]);
  });
  it("keeps the clock times when a shift moves over a clock change; the length is the real one", () => {
    const night = shift("n", "2026-03-27T21:00:00Z", "2026-03-28T05:00:00Z");
    expect(totalMs([night])).toBe(8 * HOUR);
    const moved = moveShift(night, { row: "g2", day: "2026-03-28" }, "patient", BERLIN);
    expect(moved).toMatchObject({ groupId: "g2", caregiverUserId: "u1", startsAt: "2026-03-28T21:00:00.000Z", endsAt: "2026-03-29T04:00:00.000Z" });
    expect(Date.parse(moved.endsAt) - Date.parse(moved.startsAt)).toBe(7 * HOUR);
    expect(moveShift(night, { row: "u9", day: "2026-03-20" }, "carer", BERLIN)).toMatchObject({ groupId: "g1", caregiverUserId: "u9" });
  });
  it("finds overlaps of the same caregiver only; touching shifts are fine", () => {
    const known = [shift("a", "2026-12-23T06:00:00Z", "2026-12-23T10:00:00Z"), shift("b", "2026-12-23T06:00:00Z", "2026-12-23T10:00:00Z", { caregiverUserId: "u2" })];
    const at = (startsAt: string, endsAt: string) => findOverlap({ caregiverUserId: "u1", startsAt, endsAt }, known)?.id ?? null;
    expect([at("2026-12-23T09:00:00Z", "2026-12-23T11:00:00Z"), at("2026-12-23T10:00:00Z", "2026-12-23T11:00:00Z")]).toEqual(["a", null]);
    expect(findOverlap(known[0] as LiveShift, known, "a")).toBeNull();
  });
  it("names why a cell refuses a shift", () => {
    const context = { today: "2026-12-23", openGroups: new Set(["g1"]), assignments };
    const input = (groupId: string, caregiverUserId = "u1") => ({ groupId, caregiverUserId, startsAt: "", endsAt: "", note: null });
    expect(refuseDrop(input("g1"), "2026-12-22", context)).toBe("past");
    expect(refuseDrop(input("g1"), "2027-03-24", context)).toBe("range");
    expect(refuseDrop(input("g2"), "2026-12-24", context)).toBe("consent");
    expect(refuseDrop(input("g1", "u2"), "2026-12-24", context)).toBe("assignment");
    expect(refuseDrop(input("g1"), "2027-03-23", context)).toBeNull();
  });
  it("reads the state of a shift from its visits", () => {
    const planned = shift("s", "2026-12-23T06:00:00Z", "2026-12-23T10:00:00Z");
    const visit = (over: Partial<OrgVisit>) => ({ shiftId: "s", status: "completed", isOffline: false, isCorrected: false, ...over }) as OrgVisit;
    const at = (time: string, visits: OrgVisit[] = []) => blockInfo(planned, visits, new Date(`2026-12-23T${time}:00Z`)).state;
    expect([at("05:00"), at("06:10"), at("06:20"), at("06:20", [visit({ status: "open" })]), at("11:00", [visit({})]), at("11:00", [visit({ status: "voided" })])]).toEqual(["planned", "planned", "missing", "running", "done", "missing"]);
  });
});

describe("shift form", () => {
  const draft: ShiftDraft = { groupId: "g1", caregiverUserId: "u1", day: "2026-12-24", from: "09:00", to: "13:00", note: "" };
  const check = (over: Partial<ShiftDraft>, original: LiveShift | null = null) => checkDraft({ ...draft, ...over }, ISTANBUL, "2026-12-23", original);
  it("checks the fields", () => {
    expect(check({})).toEqual({});
    expect(check({ groupId: "", caregiverUserId: "", day: "", from: "", to: "" })).toEqual({ groupId: "required", caregiverUserId: "required", day: "required", from: "required", to: "required" });
    expect(check({ to: "09:00" })).toEqual({ to: "same" });
    expect(check({ from: "09:00", to: "02:00" })).toEqual({ to: "tooLong" });
    expect(check({ day: "2026-12-22" })).toEqual({ day: "past" });
    expect(check({ day: "2027-03-24" })).toEqual({ day: "range" });
    expect(check({ note: "x".repeat(201) })).toEqual({ note: "noteLong" });
  });
  it("lets a past shift be edited on its own day", () => {
    const past = shift("p", "2026-12-21T06:00:00Z", "2026-12-21T10:00:00Z");
    expect(toDraft(past, ISTANBUL)).toMatchObject({ day: "2026-12-21", from: "09:00", to: "13:00" });
    expect(check({ day: "2026-12-21" }, past)).toEqual({});
    expect(check({ day: "2026-12-20" }, past)).toEqual({ day: "past" });
  });
  it("counts 16 hours in real time on the night the clocks change", () => {
    const night = { ...draft, day: "2026-03-28", from: "17:00", to: "10:00" };
    expect(checkDraft(night, BERLIN, "2026-03-20", null)).toEqual({});
    expect(checkDraft({ ...night, day: "2026-03-27" }, BERLIN, "2026-03-20", null)).toEqual({ to: "tooLong" });
    expect(draftSpan(night, BERLIN)?.isOvernight).toBe(true);
  });
});

describe("copying a week", () => {
  const context = { timeZone: BERLIN, today: "2026-03-23", openGroups: new Set(["g1", "g2"]), assignments };
  const monday = shift("a", "2026-03-23T08:00:00Z", "2026-03-23T12:00:00Z");
  it("keeps clock times over the clock change and skips what clashes, with the reason", () => {
    const source = [monday, shift("b", "2026-03-24T08:00:00Z", "2026-03-24T12:00:00Z"), shift("c", "2026-03-25T08:00:00Z", "2026-03-25T09:00:00Z", { groupId: "g3" }), shift("d", "2026-03-25T08:00:00Z", "2026-03-25T09:00:00Z", { caregiverUserId: "u2" })];
    const taken = shift("t", "2026-03-31T08:00:00Z", "2026-03-31T09:00:00Z", { groupId: "g2" });
    const plan = planCopy(source, [taken], context);
    expect(plan.create.map((item) => [item.shift.id, item.input.startsAt])).toEqual([["a", "2026-03-30T07:00:00.000Z"]]);
    expect(plan.skipped.map((item) => [item.shift.id, item.reason])).toEqual([["b", "overlap"], ["c", "consent"], ["d", "assignment"]]);
  });
  it("adds nothing the second time", () => {
    const first = planCopy([monday], [], context);
    const target = first.create.map((item) => ({ ...item.shift, ...item.input, id: "copy" }));
    expect(planCopy([monday], target, context)).toMatchObject({ create: [], skipped: [{ reason: "overlap" }] });
  });
});

describe("arrow keys", () => {
  const grid = [[["s1", "s2"], [], ["a1"]], [["s3"], ["a2"], []]];
  it("steps over cells without a button and stops at the edge", () => {
    expect(nextItem(grid, "s2", "ArrowRight")).toBe("a1");
    expect(nextItem(grid, "a1", "ArrowLeft")).toBe("s1");
    expect(nextItem(grid, "s1", "ArrowDown")).toBe("s2");
    expect(nextItem(grid, "s2", "ArrowDown")).toBe("s3");
    expect(nextItem(grid, "s3", "ArrowUp")).toBe("s2");
    expect(nextItem(grid, "a1", "ArrowDown")).toBeNull();
    expect(nextItem(grid, "gone", "ArrowDown")).toBeNull();
  });
  it("aims inside the grid", () => {
    expect(nextCell(["r1", "r2"], ["d1", "d2"], { row: "r1", day: "d2" }, "ArrowRight")).toEqual({ row: "r1", day: "d2" });
    expect(nextCell(["r1", "r2"], ["d1", "d2"], { row: "r1", day: "d2" }, "ArrowDown")).toEqual({ row: "r2", day: "d2" });
    expect(cellKey("r1", "d1")).toBe("r1|d1");
  });
});
