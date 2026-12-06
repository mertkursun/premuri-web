import type { Vec3 } from "./layout";

/** The camera looks down this diagonal and never rotates; only its position and zoom change. */
export const CAMERA_HEIGHT = 0.82;
export const CAMERA_DIRECTION: Vec3 = [1, CAMERA_HEIGHT, 1];
/** Far enough back that the nearest sea in a wide shot is still in front of the camera. */
export const CAMERA_DISTANCE = 160;

const YAW = Math.atan2(CAMERA_DIRECTION[0], CAMERA_DIRECTION[2]);
/** Camera elevation above the ground plane, in radians. */
export const PITCH = Math.atan2(CAMERA_HEIGHT, Math.hypot(CAMERA_DIRECTION[0], CAMERA_DIRECTION[2]));

/** Euler rotation (YXZ) that turns a flat icon to face the camera. Constant because the camera never rotates. */
export const FACING: readonly [number, number, number] = [-PITCH, YAW, 0];

export type PlanePoint = readonly [number, number];

/** World point to the camera's image plane, in world units: x to the right, y up. Used for framing and the SVG map. */
export const toPlane = ([x, y, z]: Vec3): PlanePoint => [
  (x - z) * Math.SQRT1_2,
  y * Math.cos(PITCH) - (x + z) * Math.SQRT1_2 * Math.sin(PITCH),
];

export interface Bounds { minX: number; maxX: number; minY: number; maxY: number }

export const boundsOf = (points: readonly Vec3[]): Bounds =>
  points.map(toPlane).reduce<Bounds>(
    (box, [x, y]) => ({ minX: Math.min(box.minX, x), maxX: Math.max(box.maxX, x), minY: Math.min(box.minY, y), maxY: Math.max(box.maxY, y) }),
    { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity },
  );
