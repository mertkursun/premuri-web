import type { Vec3 } from "../scene/layout";
import { boundsOf, type Bounds } from "../scene/view";
import { eventProgress, lerp, ramp, stopPresence } from "../timeline";
import { MOMENT, PERSONAL_KEY, PERSONAL_STOPS, personalKey } from "./stops";

/** Pure maths of the thirty-day ring (no three.js): shared by the 3D scene, the flat SVG and the camera. */

export const DAY_COUNT = 30;
export const RING_RADIUS = 10;
export const STEP = (Math.PI * 2) / DAY_COUNT;
/** Tile box: `across` runs along the radius, `along` around the ring. */
export const TILE = { across: 2.3, along: 1.72, height: 0.36, lift: 0.85 } as const;
/** Ground angle of the ring point nearest the camera (the camera looks down the x = z diagonal). */
export const FRONT = Math.PI / 4;
/** "Your" house on the map, at the map's own size: the ring is built around that very house (see scene/ring.ts). */
export const HOUSE = { width: 3.2, height: 2.4, roof: 1.2 } as const;
/** Emergency contacts stand outside the ring, either side of the SOS tile. */
export const CONTACTS = { radius: RING_RADIUS + 4, spread: 0.38 } as const;
/** The closing page: a 5 x 6 sheet of day cells lying where the house stood. */
/** Rows are deeper than columns are wide, so the cells look square from the camera's angle. */
export const PAGE = { columns: 5, cell: 1.3, cellDepth: 1.9, tile: 1.0, tileDepth: 1.5, thickness: 0.1, y: 0.42, margin: 0.9, header: 2.2 } as const;

/** Day shown at each camera key: nothing lit at the intro, then the stops' days. */
const KEY_DAYS: readonly number[] = [0, ...PERSONAL_STOPS.map((stop) => stop.day)];

/** How far "İyiyim" has been marked (0..1); it adds one day to the SOS stop. */
export const okayAmount = (pos: number): number => ramp(eventProgress(pos, PERSONAL_KEY.sos), MOMENT.okay, MOMENT.okay + 0.2);

/** Fractional day the story has reached: tiles below it are lit. */
export function dayAt(pos: number): number {
  const key = personalKey(pos);
  const index = Math.min(KEY_DAYS.length - 2, Math.floor(key));
  const day = lerp(KEY_DAYS[index], KEY_DAYS[index + 1], key - index);
  const okay = okayAmount(pos);
  return okay > 0 ? Math.max(day, PERSONAL_STOPS[PERSONAL_KEY.sos - 1].day + okay) : day;
}

/** How far the missed check-in has been answered (0..1): the mark lights, the pulse stops, the threads turn to the okay colour. */
export const answeredAmount = (pos: number): number => ramp(eventProgress(pos, PERSONAL_KEY.checkin), MOMENT.answered, MOMENT.answered + 0.14);

/** Local angle of a day's tile inside the ring group (day is 1-based). */
export const tileAngle = (day: number): number => (day - 1) * STEP;
/** Rotation of the ring group that brings the current day's tile to the front. */
export const ringTurn = (pos: number): number => tileAngle(Math.max(1, dayAt(pos))) - FRONT;
/** 0..1: how much of a day's tile is coloured. */
export const litAmount = (pos: number, day: number): number => Math.min(1, Math.max(0, dayAt(pos) - (day - 1)));

/** 0..1: how far a day's tile is raised (the stop's own day, plus the "İyiyim" day after the SOS). */
export function liftAmount(pos: number, day: number): number {
  const stop = PERSONAL_STOPS.findIndex((item) => item.day === day);
  const own = stop >= 0 && stop < PERSONAL_STOPS.length - 1 ? stopPresence(pos, stop + 1) : 0;
  const sosDay = PERSONAL_STOPS[PERSONAL_KEY.sos - 1].day;
  if (day === sosDay) return own * (1 - okayAmount(pos) * 0.6);
  if (day === sosDay + 1) return okayAmount(pos) * stopPresence(pos, PERSONAL_KEY.sos);
  return own;
}

/** 0..1: how far the tiles have folded into the closing page. */
export const foldAmount = (pos: number): number => ramp(eventProgress(pos, PERSONAL_KEY.closing), 0.12, 0.8);

/** Point on the ground at a local ring angle and radius, in ring-group coordinates. */
export const onRing = (angle: number, radius = RING_RADIUS, y = 0): Vec3 => [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
/** Ring-group point to world, for a ring turned by `turn` (three.js rotation.y). */
export const toWorld = ([x, y, z]: Vec3, turn: number): Vec3 => [x * Math.cos(turn) + z * Math.sin(turn), y, -x * Math.sin(turn) + z * Math.cos(turn)];
/** World point to ring-group coordinates. */
export const toRing = ([x, y, z]: Vec3, turn: number): Vec3 => [x * Math.cos(turn) - z * Math.sin(turn), y, x * Math.sin(turn) + z * Math.cos(turn)];

/** World position of the front tile's top centre (where every stop's little scene sits). */
export const FRONT_POINT: Vec3 = onRing(FRONT, RING_RADIUS, TILE.height + TILE.lift);

const RIGHT: Vec3 = [Math.SQRT1_2, 0, -Math.SQRT1_2];
const AWAY: Vec3 = [-Math.SQRT1_2, 0, -Math.SQRT1_2];
const along = (origin: Vec3, direction: Vec3, distance: number): Vec3 => [origin[0] + direction[0] * distance, origin[1] + direction[1] * distance, origin[2] + direction[2] * distance];

const PAGE_ROWS = DAY_COUNT / PAGE.columns;
/** World position of a day's cell on the closing page (rows run away from the camera, day 1 top-left). */
export function pageCell(day: number): Vec3 {
  const column = (day - 1) % PAGE.columns;
  const row = Math.floor((day - 1) / PAGE.columns);
  const side = along([0, PAGE.y, 0], RIGHT, (column - (PAGE.columns - 1) / 2) * PAGE.cell);
  return along(side, AWAY, ((PAGE_ROWS - 1) / 2 - row) * PAGE.cellDepth - PAGE.header / 2);
}
export const PAGE_SIZE = { width: PAGE.columns * PAGE.cell + PAGE.margin * 2, depth: PAGE_ROWS * PAGE.cellDepth + PAGE.margin * 2 + PAGE.header } as const;

const circle = (radius: number, y: number): Vec3[] => Array.from({ length: 16 }, (_, index) => onRing((index / 16) * Math.PI * 2, radius, y));
const WHOLE: Bounds = boundsOf([...circle(RING_RADIUS + 2.6, 0), [0, HOUSE.height + HOUSE.roof + 1.2, 0]]);
const frontPoint = (side: number, depth: number, y: number): Vec3 => along(along(onRing(FRONT, RING_RADIUS, y), RIGHT, side), AWAY, depth);
const CLOSE: Bounds = boundsOf([frontPoint(-5.2, 0, 0), frontPoint(5.2, 0, 0), frontPoint(0, -2.2, 0), frontPoint(0, 2.5, 4.4)]);
/** The measurement stop looks back along the ring (earlier days lie to the right), over the days that carry bars. */
const VITALS: Bounds = boundsOf([frontPoint(9.5, 0, 0), frontPoint(-4.5, 0, 0), frontPoint(0, -2.2, 0), frontPoint(6, 6, 4.2)]);
const SOS: Bounds = boundsOf([
  frontPoint(-6.5, 0, 0), frontPoint(6.5, 0, 0), frontPoint(0, 2.5, 4),
  ...[-1, 1].map((side) => onRing(FRONT + side * CONTACTS.spread, CONTACTS.radius + 1.4, 0)),
  ...[-1, 1].map((side) => onRing(FRONT + side * CONTACTS.spread - STEP, CONTACTS.radius + 1.4, 2.4)),
]);
const SHEET: Bounds = boundsOf([...circle(Math.hypot(PAGE_SIZE.width, PAGE_SIZE.depth) / 2 + 1.2, 0), [0, 2, 0]]);

/** Camera framing per key: the whole ring, a close-up of the front tile for each stop (wider where the emergency contacts stand outside the ring), the page at the end. */
export const PERSONAL_BOUNDS: readonly Bounds[] = [WHOLE, CLOSE, CLOSE, VITALS, CLOSE, SOS, SOS, CLOSE, CLOSE, SHEET];
/** Tiles are small: the close-ups zoom further than the care map does. */
export const PERSONAL_MAX_ZOOM = 64;
