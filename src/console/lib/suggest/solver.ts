import { blockOf, dayAt, flaggedRest, HOUR, nightMs, spanOfShift, weekBounds, weekMs, type Span } from "./rules";
import type { Block, Member, Picks, RosterInputs, Slot } from "./types";

/** Pure and deterministic: the same inputs give the same draft. Staff order (the server's: name, id) breaks ties. */

const HISTORY_MS = 28 * 24 * HOUR;
const CONTINUITY_CAP = 8;
const WEIGHT = { continuity: 10, team: 3, area: 4, hour: 0.5, night: 15, rest: 5 } as const;

type Busy = ReadonlyMap<string, readonly Span[]>;

/** Recorded shifts plus the picks of this draft, by member. `without`: the slot being decided again. */
export function busyOf(inputs: RosterInputs, slots: readonly Slot[], picks: Picks, without?: string): Map<string, Span[]> {
  const busy = new Map<string, Span[]>(inputs.staff.map((member) => [member.memberId, []]));
  inputs.shifts.forEach((shift) => {
    if (shift.memberId) busy.get(shift.memberId)?.push(spanOfShift(shift));
  });
  slots.forEach((slot) => {
    const memberId = picks[slot.id];
    if (memberId && slot.id !== without) busy.get(memberId)?.push(spanOfSlot(inputs, slot));
  });
  return busy;
}

const spanOfSlot = (inputs: RosterInputs, slot: Slot): Span => ({
  start: slot.start, end: slot.end, patientId: inputs.mode === "home" ? slot.targetId : null, unitId: inputs.mode === "facility" ? slot.targetId : null,
});

export interface Facts {
  /** Shifts with this patient or unit in the four weeks before. */
  history: number;
  isSameTeam: boolean;
  /** The area both share, when the member is already there that day. */
  area: string | null;
  /** Hours of the week, this slot included. */
  hours: number;
  /** Night share of the week in percent; only for a slot with night hours. */
  night: number | null;
  /** Hours of rest the load page would flag as short, or null. */
  rest: number | null;
}

const areaCache = new WeakMap<RosterInputs["patients"], Map<string, string | null>>();
function areasOf(inputs: RosterInputs): Map<string, string | null> {
  const known = areaCache.get(inputs.patients) ?? new Map(inputs.patients.map((patient) => [patient.id, patient.areaLabel]));
  areaCache.set(inputs.patients, known);
  return known;
}

export function factsOf(inputs: RosterInputs, member: Member, busy: readonly Span[], slot: Slot): Facts {
  const week = weekBounds(inputs);
  const all = [...busy, spanOfSlot(inputs, slot)];
  const history = busy.filter((span) => (span.patientId ?? span.unitId) === slot.targetId && span.start < week.from && span.start >= week.from - HISTORY_MS).length;
  const patient = inputs.patients.find((item) => item.id === slot.targetId);
  const areaOf = (id: string | null) => (id ? areasOf(inputs).get(id) ?? null : null);
  const day = dayAt(slot.start, inputs.timeZone);
  const isThere = patient?.areaLabel != null && busy.some((span) => dayAt(span.start, inputs.timeZone) === day && areaOf(span.patientId) === patient.areaLabel);
  const inWeek = all.filter((span) => span.end > week.from && span.start < week.to);
  const total = weekMs(inWeek, week);
  const isNight = nightMs(slot, inputs.timeZone) > 0;
  const night = inWeek.reduce((sum, span) => sum + nightMs(span, inputs.timeZone), 0);
  return {
    history,
    isSameTeam: patient?.teamIds.some((id) => member.teamIds.includes(id)) === true,
    area: isThere ? (patient?.areaLabel ?? null) : null,
    hours: total / HOUR,
    night: isNight && total > 0 ? Math.round((night / total) * 100) : null,
    rest: flaggedRest(inputs, busy, slot),
  };
}

function scoreOf(inputs: RosterInputs, facts: Facts): number {
  const isNightHeavy = facts.night !== null && facts.night > inputs.settings.nightRatioHigh * 100;
  return Math.min(facts.history, CONTINUITY_CAP) * WEIGHT.continuity + (facts.isSameTeam ? WEIGHT.team : 0) + (facts.area ? WEIGHT.area : 0)
    - facts.hours * WEIGHT.hour - (isNightHeavy ? WEIGHT.night : 0) - (facts.rest === null ? 0 : WEIGHT.rest);
}

export interface Ranked { member: Member; facts: Facts }
export interface Candidates { eligible: Ranked[]; blocked: { member: Member; block: Block }[] }

/** Who can take a slot (best first) and why the others cannot. */
export function candidatesFor(inputs: RosterInputs, slot: Slot, busy: Busy): Candidates {
  const eligible: (Ranked & { score: number })[] = [];
  const blocked: Candidates["blocked"] = [];
  inputs.staff.forEach((member) => {
    const own = busy.get(member.memberId) ?? [];
    const block = blockOf(inputs, member, own, slot);
    if (block) blocked.push({ member, block });
    else {
      const facts = factsOf(inputs, member, own, slot);
      eligible.push({ member, facts, score: scoreOf(inputs, facts) });
    }
  });
  return { eligible: eligible.sort((a, b) => b.score - a.score), blocked };
}

/** Greedy: the places fewest people can take are filled first. */
export function solve(inputs: RosterInputs, slots: readonly Slot[]): Picks {
  const busy = busyOf(inputs, [], {});
  const choices = new Map(slots.map((slot) => [slot.id, inputs.staff.filter((member) => !blockOf(inputs, member, busy.get(member.memberId) ?? [], slot)).length]));
  const order = [...slots].sort((a, b) => (choices.get(a.id) ?? 0) - (choices.get(b.id) ?? 0) || a.start - b.start || a.id.localeCompare(b.id));
  const picks: Record<string, string | null> = {};
  order.forEach((slot) => {
    const best = candidatesFor(inputs, slot, busy).eligible[0];
    picks[slot.id] = best?.member.memberId ?? null;
    if (best) busy.get(best.member.memberId)?.push(spanOfSlot(inputs, slot));
  });
  return picks;
}
