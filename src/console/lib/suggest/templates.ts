import type { Template } from "./types";

/** Templates on the clock: which are the same shift twice, and which can be staffed side by side. */
const DAY = 24 * 60;
/** Two shifts may share this much for a handover without counting as covering the same hours. */
const HANDOVER_MIN = 60;

const startMinute = (template: Template): number => {
  const [hours, minutes] = template.startTime.split(":").map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
};

export const rangeKey = (template: Template): string => `${startMinute(template)}+${template.durationMin}`;

const byName = (a: Template, b: Template): number => a.name.length - b.name.length || a.name.localeCompare(b.name, "tr") || a.id.localeCompare(b.id);

/** One template per time range (the plainest name), in the order the templates came. */
export function distinctTemplates(templates: readonly Template[]): Template[] {
  const kept = new Map<string, Template>();
  [...templates].sort(byName).forEach((template) => {
    if (!kept.has(rangeKey(template))) kept.set(rangeKey(template), template);
  });
  const ids = new Set([...kept.values()].map((template) => template.id));
  return templates.filter((template) => ids.has(template.id));
}

const minutesOf = (template: Template): number[] =>
  Array.from({ length: Math.min(template.durationMin, DAY) }, (_, index) => (startMinute(template) + index) % DAY);

const unionOf = (templates: readonly Template[]): Set<number> => new Set(templates.flatMap(minutesOf));

const clashes = (a: Template, b: Template): boolean => {
  const taken = unionOf([a]);
  return minutesOf(b).filter((minute) => taken.has(minute)).length > HANDOVER_MIN;
};

/** Whether the others leave no more than a handover of this template's hours open. A short template needs one of them. */
export function isCoveredBy(template: Template, others: readonly Template[]): boolean {
  const taken = unionOf(others);
  const own = minutesOf(template);
  const open = own.filter((minute) => !taken.has(minute)).length;
  return open <= HANDOVER_MIN && open < own.length;
}

/** Partial covers kept while searching: far more than a real facility's templates can combine into. */
const BEAM = 256;

interface Choice { set: Template[]; order: number[]; taken: Set<number>; score: number[] }

const compare = (a: number[], b: number[]): number => {
  const at = a.findIndex((value, index) => value !== b[index]);
  if (at < 0) return a.length - b.length;
  return b[at] === undefined ? 1 : (a[at] ?? 0) - (b[at] ?? 0);
};

/** Higher score first; a tie goes to the set that starts earliest. */
const ranked = (a: Choice, b: Choice): number => compare(b.score, a.score) || compare(a.order, b.order);

/**
 * The templates that cover the day, once where they can. In this order: the most shifts really worked (`used`), the
 * most hours of the day, then the shorter shifts. Hours that set leaves open are filled even where that overlaps. The search is bounded: templates of an hour or less never clash, so trying every
 * set would double with each one.
 */
export function coverOnce(templates: readonly Template[], used: (template: Template) => number): Template[] {
  const ordered = [...templates].sort((a, b) => startMinute(a) - startMinute(b) || a.durationMin - b.durationMin || byName(a, b));
  const add = (choice: Choice, template: Template, index: number): Choice => {
    const set = [...choice.set, template];
    const taken = new Set([...choice.taken, ...minutesOf(template)]);
    return { set, order: [...choice.order, index], taken, score: [(choice.score[0] ?? 0) + used(template), taken.size, set.length] };
  };
  const empty: Choice = { set: [], order: [], taken: new Set(), score: [0, 0, 0] };
  /* Worked out once per pair: the search asks it again and again. */
  const conflicts = ordered.map((template) => ordered.map((other) => clashes(template, other)));
  const choices = ordered.reduce<Choice[]>((kept, template, index) => {
    const grown = kept.filter((choice) => !choice.order.some((item) => conflicts[index]?.[item])).map((choice) => add(choice, template, index));
    return [...kept, ...grown].sort(ranked).slice(0, BEAM);
  }, [empty]);
  return fillOpen(choices[0]?.set ?? [], ordered, used);
}

/** Adds, one at a time, whatever still covers the most open time, while that is more than a handover. */
function fillOpen(set: Template[], ordered: readonly Template[], used: (template: Template) => number): Template[] {
  const taken = unionOf(set);
  const open = (template: Template): number => minutesOf(template).filter((minute) => !taken.has(minute)).length;
  const [next] = ordered.filter((template) => open(template) > HANDOVER_MIN).sort((a, b) => open(b) - open(a) || used(b) - used(a));
  return next ? fillOpen([...set, next], ordered, used) : set;
}
