import { KEY } from "../stops";
import { KEY_COUNT, cameraKey, lerp } from "../timeline";
import { KEY_BOUNDS } from "./framing";
import type { Vec3 } from "./layout";
import { toPlane, type Bounds } from "./view";

/** Camera framing maths (no three.js): where the image-plane centre is and how many pixels one world unit takes. */

export interface Frame { cx: number; cy: number; zoom: number }
export interface Size { width: number; height: number }

const DESKTOP_MIN_WIDTH = 901;
/** Past this many pixels per world unit the low-poly blocks stop looking like places on a map. */
const MAX_ZOOM = 38;
const NAV_CLEARANCE = 82;
/** Phone: the panel sticks to the bottom and takes about this share of the height. */
const PHONE_PANEL_SHARE = 0.42;
const PHONE_SIDE = 10;
/** Desktop: the panel sits bottom-left; the scene gets everything to its right. Widths and the breakpoint mirror story3d.css. */
const DESKTOP_PANEL = { width: 560, wideWidth: 660, wideFrom: { width: 1200, height: 700 } } as const;
const panelWidth = ({ width, height }: Size): number =>
  width >= DESKTOP_PANEL.wideFrom.width && height >= DESKTOP_PANEL.wideFrom.height ? DESKTOP_PANEL.wideWidth : DESKTOP_PANEL.width;
const DESKTOP_GAP = 36;

/** Intro: the headline sits on the sky (top-left on desktop, under the nav on phones); the scene fills the rest and may bleed. */
const INTRO_FREE = {
  phone: { left: 0, right: 0, top: 0.43, bottom: 0.16 },
  desktop: { left: 0.1, right: 0.03, top: 0.41, bottom: 0.04 },
  /** Small landscape screens: text on the left, scene on the right. */
  landscape: { left: 0.44, right: 0.02, top: 0.2, bottom: 0.08 },
} as const;
/** Where the ground has dissolved into haze, as a fraction of the height from the top: a sky band at the intro, off-screen at the stops. */
export const HAZE_LINE = { phone: 0.37, desktop: 0.33, stops: -0.06, depth: 0.12 } as const;
/** Barely visible idle sway of the opening shot, in world units and radians per second. */
const DRIFT = { amount: 0.16, speed: 0.22, until: 0.3 } as const;

interface Insets { left: number; right: number; top: number; bottom: number }

export const isDesktop = (size: Size): boolean => size.width >= DESKTOP_MIN_WIDTH;

function freeArea(size: Size, key: number): Insets {
  const { width, height } = size;
  if (key === 0) {
    const share = isDesktop(size) ? INTRO_FREE.desktop : width > height ? INTRO_FREE.landscape : INTRO_FREE.phone;
    return { left: width * share.left, right: width * share.right, top: height * share.top, bottom: height * share.bottom };
  }
  if (width < DESKTOP_MIN_WIDTH) return { left: PHONE_SIDE, right: PHONE_SIDE, top: NAV_CLEARANCE, bottom: height * PHONE_PANEL_SHARE };
  const edge = Math.min(64, Math.max(32, width * 0.045));
  return { left: edge + panelWidth(size) + DESKTOP_GAP, right: DESKTOP_GAP, top: NAV_CLEARANCE, bottom: DESKTOP_GAP };
}

/** Largest zoom at which `bounds` fits the part of the screen that HTML does not cover, centred there. */
export function fit(bounds: Bounds, size: Size, key: number, maxZoom = MAX_ZOOM): Frame {
  const free = freeArea(size, key);
  const freeWidth = size.width - free.left - free.right;
  const freeHeight = size.height - free.top - free.bottom;
  const zoom = Math.min(maxZoom, freeWidth / (bounds.maxX - bounds.minX), freeHeight / (bounds.maxY - bounds.minY));
  const offsetX = free.left + freeWidth / 2 - size.width / 2;
  const offsetY = size.height / 2 - (free.top + freeHeight / 2);
  return { cx: (bounds.minX + bounds.maxX) / 2 - offsetX / zoom, cy: (bounds.minY + bounds.maxY) / 2 - offsetY / zoom, zoom };
}

/** Frame at a story position for a story's own key framings: holds on each stop, glides (position linear, zoom geometric) between them. */
export function frameFor(keyBounds: readonly Bounds[], pos: number, size: Size, maxZoom = MAX_ZOOM): Frame {
  const key = cameraKey(pos, keyBounds.length - 1);
  const index = Math.min(keyBounds.length - 2, Math.floor(key));
  const t = key - index;
  const [from, to] = [fit(keyBounds[index], size, index, maxZoom), fit(keyBounds[index + 1], size, index + 1, maxZoom)];
  return { cx: lerp(from.cx, to.cx, t), cy: lerp(from.cy, to.cy, t), zoom: Math.exp(lerp(Math.log(from.zoom), Math.log(to.zoom), t)) };
}

/** The patient care story's camera. */
export const frameAt = (pos: number, size: Size): Frame => frameFor(KEY_BOUNDS, pos, size);

/** The opening shot sways very slightly so the page is alive before the first scroll; fades out as the story starts. */
export function withDrift(frame: Frame, pos: number, time: number): Frame {
  const amount = DRIFT.amount * Math.max(0, 1 - pos / DRIFT.until);
  return { ...frame, cx: frame.cx + Math.sin(time * DRIFT.speed) * amount, cy: frame.cy + Math.cos(time * DRIFT.speed * 0.8) * amount * 0.5 };
}

/** After dark the land must dissolve into the night sky again, or the wide closing shot becomes a lit field. */
const NIGHT_HAZE = { nightLine: 0.06, closingLine: { phone: 0.08, desktop: 0.3 }, nightDepth: 0.2, closingDepth: 0.3 } as const;

/** Value per camera key (intro, the day stops, the night stops, closing), interpolated like the camera. */
function perKey(pos: number, intro: number, day: number, night: number, closing: number): number {
  const key = cameraKey(pos);
  const index = Math.min(KEY_COUNT - 2, Math.floor(key));
  const at = (k: number): number => (k === 0 ? intro : k === KEY_COUNT - 1 ? closing : k >= KEY.night ? night : day);
  return lerp(at(index), at(index + 1), key - index);
}

/** Haze line (fraction of the height from the top) at a story position. */
export function hazeLine(pos: number, size: Size): number {
  const layout = isDesktop(size) ? "desktop" : "phone";
  return perKey(pos, HAZE_LINE[layout], HAZE_LINE.stops, NIGHT_HAZE.nightLine, NIGHT_HAZE.closingLine[layout]);
}

/** How far below the line (fraction of the height) the ground starts to fade. */
export const hazeDepth = (pos: number): number => perKey(pos, HAZE_LINE.depth, HAZE_LINE.depth, NIGHT_HAZE.nightDepth, NIGHT_HAZE.closingDepth);

/** Image-plane height (world units) shown at a fraction of the screen height from the top. */
export const planeYAt = (fraction: number, frame: Frame, size: Size): number => frame.cy + (size.height * (0.5 - fraction)) / frame.zoom;

/** World point to CSS pixels inside the canvas, for the HTML chips. */
export function toScreen(point: Vec3, frame: Frame, size: Size): readonly [number, number] {
  const [x, y] = toPlane(point);
  return [size.width / 2 + (x - frame.cx) * frame.zoom, size.height / 2 - (y - frame.cy) * frame.zoom];
}
