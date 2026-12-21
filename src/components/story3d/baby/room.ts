import type { Vec3 } from "../scene/layout";
import { boundsOf, type Bounds } from "../scene/view";
import { lerp, ramp } from "../timeline";
import { BABY_COUNT, babyKey } from "./stops";

/**
 * Pure maths of the nursery (no three.js): shared by the 3D scene, the flat SVG and the camera.
 * The camera looks down the x = z diagonal, so the wall on the plane x = -HALF is the left wall
 * and the one on z = -HALF the right wall; the two walls nearest the viewer are cut away.
 */

export const ROOM = { half: 5, height: 6.4, wall: 0.3 } as const;
/** Crib against the left wall; the mobile hangs over it. */
export const CRIB = { at: [-3.5, 0, -2.5] as Vec3, width: 2, length: 3.2, height: 1.5, legs: 0.5 } as const;
export const MOBILE = { hub: [-3.3, 5.3, -2.5] as Vec3, radius: 1.3, drop: 1.05, lower: 0.5 } as const;
/** Armchair under the window, facing the room. */
export const CHAIR = { at: [0.2, 0, -3.7] as Vec3, width: 2, depth: 1.7, seat: 0.9, back: 2.3 } as const;
/** Window in the right wall (x is its centre along the wall). */
export const WINDOW = { x: 0.2, width: 2.9, bottom: 2.9, height: 2.5 } as const;
export const TABLE = { at: [3.7, 0, -4] as Vec3, size: 1.1, height: 1.2 } as const;
/** Wall calendar over the side table, on the right wall. */
export const CALENDAR = { x: 3.7, y: 4.1, width: 1.7, height: 1.6, columns: 4, rows: 3 } as const;
/** Height ruler and the growth chart on the left wall (z along the wall). */
export const RULER = { z: 0.6, height: 4.4, width: 0.34 } as const;
export const CHART = { fromZ: 1.4, toZ: 4.5, bottom: 1.5, height: 2.9 } as const;

/** Ground angle that faces the camera: the mobile's current figure hangs there. */
export const FRONT = Math.PI / 4;
const FIGURE_STEP = (Math.PI * 2) / BABY_COUNT;

/** Angle of figure `index` (0-based, one per stop) on the mobile's ring at a story position. */
export const figureAngle = (index: number, pos: number): number => FRONT + (index - (babyKey(pos) - 1)) * FIGURE_STEP;
/** 0..1: how much figure `index` is the current one (it lowers and lights). */
export const figureFront = (index: number, pos: number): number => 1 - ramp(Math.abs(index - (babyKey(pos) - 1)), 0.15, 0.6);
/** World position of figure `index`. */
export function figurePoint(index: number, pos: number): Vec3 {
  const angle = figureAngle(index, pos);
  return [
    MOBILE.hub[0] + Math.cos(angle) * MOBILE.radius,
    MOBILE.hub[1] - MOBILE.drop - figureFront(index, pos) * MOBILE.lower,
    MOBILE.hub[2] + Math.sin(angle) * MOBILE.radius,
  ];
}

/** Value of a per-key list at a story position, eased between keys. */
export function atKey(values: readonly number[], pos: number): number {
  const key = babyKey(pos);
  const index = Math.min(values.length - 2, Math.floor(key));
  return lerp(values[index], values[index + 1], key - index);
}

/** How dark the room is per camera key (0 day, 1 the deep of the night). */
const DARKNESS: readonly number[] = [0.15, 0.82, 1, 0.08, 0, 0, 0.88, 0, 0, 0, 0, 0, 0.72];
/** How bright the night lamp burns per camera key. */
const LAMP: readonly number[] = [0.5, 1, 0.3, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1];
/** Daylight falling through the window onto the floor. */
const SUNBEAM: readonly number[] = [0.25, 0, 0, 1, 0.7, 0.55, 0, 0.8, 0.5, 0.4, 0.5, 0.7, 0];
export const darkness = (pos: number): number => atKey(DARKNESS, pos);
export const lampGlow = (pos: number): number => atKey(LAMP, pos);
export const sunbeam = (pos: number): number => atKey(SUNBEAM, pos);

/** A point on the left wall's inner face (z along the wall, y up). */
export const onLeftWall = (z: number, y: number, out = 0.02): Vec3 => [-ROOM.half + out, y, z];
/** A point on the right wall's inner face (x along the wall, y up). */
export const onRightWall = (x: number, y: number, out = 0.02): Vec3 => [x, y, -ROOM.half + out];

/** Growth readings on the chart: age (0..1 across the chart; the wall's near end is screen-left, so age runs from `toZ` to `fromZ`) and height (0..1 up it). */
export const GROWTH_POINTS: readonly (readonly [number, number])[] = [[0.04, 0.12], [0.22, 0.34], [0.42, 0.52], [0.64, 0.66], [0.9, 0.78]];
export const chartPoint = ([age, value]: readonly [number, number], out = 0.06): Vec3 =>
  onLeftWall(lerp(CHART.toZ, CHART.fromZ, age), CHART.bottom + value * CHART.height, out);

const H = ROOM.half;
const corners = (y: number): Vec3[] => [[-H, y, -H], [H, y, -H], [-H, y, H], [H, y, H]];
const WHOLE: Bounds = boundsOf([...corners(0), [-H, ROOM.height, -H], [H, ROOM.height, -H], [-H, ROOM.height, H]]);
/** The back corner: crib, mobile, armchair, window. */
const CORNER: Bounds = boundsOf([[-H, 0, -H], [-H, ROOM.height, -H], [-H, 0.2, 1.4], [-H, ROOM.height, 1.4], [3, 0, -H], [3, ROOM.height, -H], [-1.5, 0, 1]]);
/** The left wall: crib, ruler and chart. */
const GROWTH: Bounds = boundsOf([[-H, 0, -H], [-H, ROOM.height, -H], [-H, 0, H], [-H, ROOM.height, H], [-1.2, 0, 2], [-0.5, 0, -H]]);

/** Camera framing per key. One room: the camera only leans in and out. */
export const BABY_BOUNDS: readonly Bounds[] = [WHOLE, CORNER, CORNER, WHOLE, CORNER, WHOLE, CORNER, WHOLE, GROWTH, WHOLE, WHOLE, WHOLE, WHOLE];
export const BABY_MAX_ZOOM = 78;
