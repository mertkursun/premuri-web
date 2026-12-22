import { AREA_HOMES, ROOF_RISE, buildingById, type BuildingShape, type Vec3 } from "../scene/layout";
import { HAZE_LINE, frameFor, isDesktop, toScreen, type Frame, type Size } from "../scene/rig";
import { groundY, pathDistance } from "../scene/terrain";
import { boundsOf, type Bounds } from "../scene/view";
import { cameraKey, clamp01, lerp } from "../timeline";
import { PATH_STOP_IDS } from "./moments";

/**
 * The pregnancy story's path on the map, as pure maths (no three.js): forty stepping stones, one per week, from the door of the
 * pregnancy home in the coastal town to the door of the hospital in the city (the birth happens there, not at the baby home). The scene, the camera, the labels and
 * the flat drawing all read it from here.
 */
export const WEEKS = 40;
/** Stops of the story (see `PATH_STOP_IDS`). */
export const PATH_COUNT = PATH_STOP_IDS.length;
/** Week the marker stands on per camera key: the door, then the twelve stops (the last two both stand at the hospital's door). */
export const WEEK_AT: readonly number[] = [1, 5, 8, 12, 14, 18, 20, 28, 30, 33, 35, 40, 40];
/** Weeks drawn as larger stones: a sample check-up calendar (the app's own calendar depends on the country chosen). */
export const CHECKUP_WEEKS: readonly number[] = [8, 12, 16, 20, 24, 28, 32, 36, 38];
/** The last stones: they beat at the labour stop. */
export const LAST_WEEKS = 3;

const DOOR_OUT = 1.05;
const [FROM, TO] = [AREA_HOMES.pregnancy, buildingById("hospital")];
const door = (home: BuildingShape): readonly [number, number] => [home.x, home.z + home.depth / 2 + DOOR_OUT];
/**
 * Offsets from the first door (world x, z): out of the door and past the side of the house that faces the camera, over the river,
 * across the fields and the hill road, into the city between the houses, to the hospital's door (checked clear of every building).
 */
const VIA: readonly (readonly [number, number])[] = [
  [1.2, 0.27], [1.75, -0.83], [1.75, -2.43], [1.9, -4.13], [0.9, -6.33], [-0.7, -9.8], [0.14, -14.32], [1.91, -18.21], [5.09, -22.1], [9.62, -24.64], [13.15, -25.35], [14.85, -27.9], [15.98, -31.01],
];
const KNOTS: readonly (readonly [number, number])[] = [door(FROM), ...VIA.map(([dx, dz]): readonly [number, number] => [FROM.x + dx, door(FROM)[1] + dz]), door(TO)];

const SAMPLES_PER_SPAN = 24;
const knot = (index: number): readonly [number, number] => KNOTS[Math.min(KNOTS.length - 1, Math.max(0, index))];
/** A point of the smooth line through the knots (Catmull-Rom), `at` in knot units. */
function onCurve(at: number): readonly [number, number] {
  const span = Math.min(KNOTS.length - 2, Math.floor(at));
  const t = at - span;
  const [a, b, c, d] = [knot(span - 1), knot(span), knot(span + 1), knot(span + 2)];
  const mix = (axis: 0 | 1): number =>
    0.5 * (2 * b[axis] + (c[axis] - a[axis]) * t + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t + (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t * t * t);
  return [mix(0), mix(1)];
}
const LINE: readonly (readonly [number, number])[] = Array.from({ length: (KNOTS.length - 1) * SAMPLES_PER_SPAN + 1 }, (_, index) => onCurve(index / SAMPLES_PER_SPAN));
/** Length walked up to each sample. */
const WALKED: readonly number[] = LINE.reduce<number[]>((sums, [x, z], index) => {
  const [px, pz] = LINE[Math.max(0, index - 1)];
  return [...sums, (sums[index - 1] ?? 0) + Math.hypot(x - px, z - pz)];
}, []);
const LENGTH = WALKED[WALKED.length - 1];

/** A stone on or beside a road or the river sits on that surface (they are drawn a little above the ground), not under it. */
const SURFACE = { reach: 1.1, rise: 0.16 } as const;
const surfaceY = (x: number, z: number): number => groundY(x, z) + (pathDistance(x, z) < SURFACE.reach ? SURFACE.rise : 0);

/** The point of the path at a share of its length (0 the pregnancy door, 1 the baby door), on the ground. */
export function pathPoint(share: number): Vec3 {
  const target = clamp01(share) * LENGTH;
  const next = Math.max(1, WALKED.findIndex((walked) => walked >= target));
  const [from, to] = [LINE[next - 1], LINE[next]];
  const t = (target - WALKED[next - 1]) / Math.max(1e-6, WALKED[next] - WALKED[next - 1]);
  const [x, z] = [lerp(from[0], to[0], t), lerp(from[1], to[1], t)];
  return [x, surfaceY(x, z), z];
}

/** Weeks the story stops on: they carry the ring, so every stop's marker stands on a ringed stone. */
const STOP_WEEKS: readonly number[] = WEEK_AT.slice(1);
export interface Stone { week: number; at: Vec3; isCheckup: boolean; isStop: boolean }
/** Where a (fractional) week is on the path: week 1 at the first door, week 40 at the last. */
export const weekPoint = (week: number): Vec3 => pathPoint((week - 1) / (WEEKS - 1));
export const STONES: readonly Stone[] = Array.from({ length: WEEKS }, (_, index) => ({ week: index + 1, at: weekPoint(index + 1), isCheckup: CHECKUP_WEEKS.includes(index + 1), isStop: STOP_WEEKS.includes(index + 1) }));
/** Distance from a ground point to the nearest stone (trees keep off the path). */
export const stoneDistance = (x: number, z: number): number => STONES.reduce((nearest, { at }) => Math.min(nearest, Math.hypot(at[0] - x, at[2] - z)), Infinity);

/** The week the marker is on at a story position: it rests on each stop's week and walks between them with the camera. */
export function weekAt(pos: number): number {
  const key = cameraKey(pos, PATH_COUNT);
  const index = Math.min(PATH_COUNT - 1, Math.floor(key));
  return lerp(WEEK_AT[index], WEEK_AT[index + 1], key - index);
}

const ROOM = 1.5;
const reach = (from: number, to: number): Vec3[] =>
  STONES.filter(({ week }) => week >= from && week <= to).flatMap(({ at: [x, y, z] }): Vec3[] => [[x - ROOM, y, z + ROOM], [x + ROOM, y, z + ROOM], [x + ROOM, y, z - ROOM], [x - ROOM, y + ROOM, z - ROOM]]);
const walls = (home: BuildingShape, room: number): Vec3[] => [
  [home.x - home.width / 2 - room, home.base, home.z + home.depth / 2 + room], [home.x + home.width / 2 + room, home.base, home.z + home.depth / 2 + room],
  [home.x + home.width / 2 + room, home.base, home.z - home.depth / 2], [home.x - home.width / 2, home.base + home.height + ROOF_RISE + room * 0.5, home.z - home.depth / 2],
];
/** Camera framing per key: the home and the first stones; the stretch around each stop's week; the hospital's door at the end. */
export const PATH_BOUNDS: readonly Bounds[] = [
  boundsOf([...walls(FROM, 1.2), ...reach(1, 12)]),
  boundsOf([...walls(FROM, 0.6), ...reach(1, 9)]),
  boundsOf(reach(3, 12)),
  boundsOf(reach(7, 16)),
  boundsOf(reach(9, 18)),
  boundsOf(reach(13, 22)),
  boundsOf(reach(15, 24)),
  boundsOf(reach(23, 32)),
  boundsOf(reach(25, 34)),
  boundsOf(reach(28, 37)),
  boundsOf(reach(30, 39)),
  boundsOf([...reach(35, 40), ...walls(TO, 1.1)]),
  boundsOf([...reach(36, 40), ...walls(TO, 1.6)]),
];
const MAX_ZOOM = 64;

/** The story's camera at a position, with where the land dissolves into the sky (the opening keeps the sky for its headline). */
export function pathViewAt(pos: number, size: Size): Frame & { haze: number } {
  const opening = isDesktop(size) ? HAZE_LINE.desktop : HAZE_LINE.phone;
  return { ...frameFor(PATH_BOUNDS, pos, size, MAX_ZOOM), haze: lerp(opening, HAZE_LINE.stops, clamp01(cameraKey(pos, PATH_COUNT))) };
}

/** Wide screens the opening is checked against, and the part of them its text covers (shares of the screen). */
const TEXT_SCREENS: readonly Size[] = [{ width: 1485, height: 812 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }];
const TEXT_AREA = { right: 0.5, bottom: 0.7 } as const;
/** Whether a point of the map stands behind the opening's text (trees keep out of there, as they do behind the care story's headline). */
export const isBehindOpeningText = (point: Vec3): boolean => TEXT_SCREENS.some((size) => {
  const [x, y] = toScreen(point, frameFor(PATH_BOUNDS, 0, size, MAX_ZOOM), size);
  return x > 0 && x < size.width * TEXT_AREA.right && y > 0 && y < size.height * TEXT_AREA.bottom;
});
