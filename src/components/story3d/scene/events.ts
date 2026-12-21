import { KEY } from "../stops";
import { eventProgress, ramp } from "../timeline";
import { buildingById, type BuildingId, type Vec3 } from "./layout";

/** When and where the story's events happen. Pure data and maths: shared by the 3D icons and the HTML label chips. */

const ICON_RISE = 1;
const EDGE = 0.08;

/** A spot in front of a building's near corner, where an icon is never hidden by the building. */
export const beside = (id: BuildingId, dx = 0, dy = 0): Vec3 => {
  const b = buildingById(id);
  return [b.x + b.width / 2 + 0.7 + dx, b.base + b.height + ICON_RISE + dy, b.z + b.depth / 2 + 0.7];
};

/** 1 between `from` and `to` (of a stop's event progress), with soft edges. */
export const between = (value: number, from: number, to: number): number => ramp(value, from, from + EDGE) * (1 - ramp(value, to, to + EDGE));
export const after = (value: number, from: number): number => ramp(value, from, from + EDGE);

/** When each daytime event happens within its stop (0..1). */
export const AT = {
  dose: { taken: 0.3 },
  vitals: { shown: 0.08, saved: 0.38 },
  /* The appointment is saved at your sibling's, then reaches the feed you and your mother read. */
  appt: { saved: 0.3, shared: 0.46 },
  visit: { recording: 0.06, summary: 0.56 },
  pharmacy: { framed: 0.08, flash: 0.22, added: 0.34, warned: 0.62 },
  /* The caregiver's note of the day is saved at the mother's house and travels to both phones. */
  notes: { saved: 0.3 },
  /* The week's tasks are shared out: yours, then your sibling's. */
  tasks: { yours: 0.24, theirs: 0.44 },
} as const;

/** The late evening dose (0..1 of its stop): due and open, the alert reaches the person on duty, they call, the dose is logged. */
export const LATE_AT = { alert: 0.24, call: 0.48, taken: 0.74 } as const;

/** When (0..1 of the evening stop) the duty marker leaves your phone and lands on your sibling's. */
export const HOP = { from: 0.25, to: 0.7 } as const;
export const dutyHop = (pos: number): number => ramp(eventProgress(pos, KEY.duty), HOP.from, HOP.to);

/** Point at `t` of a quadratic arc. */
export const quadAt = (from: Vec3, control: Vec3, to: Vec3, t: number): Vec3 => {
  const mix = (index: 0 | 1 | 2): number => (1 - t) ** 2 * from[index] + 2 * (1 - t) * t * control[index] + t ** 2 * to[index];
  return [mix(0), mix(1), mix(2)];
};
