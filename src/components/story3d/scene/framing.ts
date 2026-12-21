import { HUB_SIBLING, HUB_YOU, ROOF_RISE, buildingById, type BuildingId, type Vec3 } from "./layout";
import { THREADS, threadPoint } from "./threads";
import { boundsOf, type Bounds } from "./view";

/** What each camera key must keep in frame. Wide shots hold whole threads; close shots hold one place and the first stretch of its thread. */

const MARGIN = 1.4;
const HUB_HALF = 2;

const block = (id: BuildingId): Vec3[] => {
  const b = buildingById(id);
  const top = b.base + b.height + ROOF_RISE + 1.6;
  return [
    [b.x - b.width / 2 - MARGIN, b.base, b.z + b.depth / 2 + MARGIN],
    [b.x + b.width / 2 + MARGIN, b.base, b.z + b.depth / 2 + MARGIN],
    [b.x + b.width / 2 + MARGIN, b.base, b.z - b.depth / 2],
    [b.x - b.width / 2, top, b.z - b.depth / 2],
    [b.x + b.width / 2 + MARGIN, top, b.z + b.depth / 2],
  ];
};
const hub = ([x, y, z]: Vec3): Vec3[] => [[x - HUB_HALF, y + HUB_HALF, z], [x + HUB_HALF, y - HUB_HALF, z]];
/** Highest stretch of a thread, so the arc itself is never cropped. */
const arc = (id: string): Vec3[] => THREADS.filter((thread) => thread.id === id).flatMap((thread) => [0.35, 0.5, 0.65].map((t) => threadPoint(thread, t)));

/** A close shot of one place: the event at the door is the subject, the phones are out of frame. */
const close = (id: BuildingId, room = 8): Vec3[] => {
  const b = buildingById(id);
  return [...block(id), [b.x + room, b.base + b.height + ROOF_RISE + 3.4, b.z - 1], [b.x - room * 0.8, b.base, b.z + room * 0.8]];
};

/** The three homes, both phones and every thread between them. */
const FAMILY: Vec3[] = [...block("gran"), ...block("you"), ...block("sibling"), ...hub(HUB_YOU), ...hub(HUB_SIBLING), ...arc("you"), ...arc("sibling"), ...arc("family")];
const REGION_PAD = 3;
const CITY: Vec3[] = [...block("hospital"), ...block("pharmacy")];
const REGION: Vec3[] = [...FAMILY, ...CITY, ...[...FAMILY, ...CITY].map(([x, y, z]): Vec3 => [x + (x > 0 ? REGION_PAD : -REGION_PAD), y, z + (z > 0 ? REGION_PAD : -REGION_PAD)])];

/** The mother's house and both phones with their threads: the dose reaches you and your sibling at once. */
const BOTH_PHONES: Vec3[] = [...block("gran"), ...block("you"), ...block("sibling"), ...hub(HUB_YOU), ...hub(HUB_SIBLING), ...arc("you"), ...arc("sibling")];

/** Fit points per camera key: intro, dose, vitals, appt, visit, pharmacy, duty, late, night, notes, tasks, closing. */
const FITS: readonly Vec3[][] = [
  FAMILY,
  BOTH_PHONES,
  close("gran"),
  /* The appointment is made at your sibling's: their house, their phone and the family threads it travels on. */
  [...block("sibling"), ...block("gran"), ...hub(HUB_SIBLING), ...hub(HUB_YOU), ...arc("share"), ...arc("call")],
  close("hospital", 10),
  close("pharmacy"),
  [...close("sibling", 10), ...hub(HUB_SIBLING)],
  /* The late dose: the mother's house, the house on duty, both phones and the two threads between them. */
  [...block("gran"), ...block("sibling"), ...hub(HUB_SIBLING), ...hub(HUB_YOU), ...arc("sibling"), ...arc("call")],
  FAMILY,
  /* The caregiver's note is written at the mother's house. */
  close("gran", 10),
  FAMILY,
  REGION,
];

export const KEY_BOUNDS: readonly Bounds[] = FITS.map(boundsOf);
