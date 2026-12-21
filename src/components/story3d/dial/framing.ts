import { fit, isDesktop, type Frame, type Size } from "../scene/rig";
import type { Bounds } from "../scene/view";
import { lerp } from "../timeline";
import { DIAL_COUNT, dialKey } from "./stops";
import { DIAL_BOUNDS, DIAL_MAX_ZOOM } from "./world";

/** Camera framing of the dial story (no three.js): shared by the scene and the flat placeholder. */

interface Insets { left: number; right: number; top: number; bottom: number }

/** The opening: the text has the left (desktop) or the top (phone); the dial gets the rest. Shares of the screen. */
const OPENING = {
  desktop: { left: 0.5, right: 0.03, top: 0.12, bottom: 0.05 },
  phone: { left: 0.02, right: 0.02, top: 0.46, bottom: 0.14 },
  landscape: { left: 0.46, right: 0.02, top: 0.2, bottom: 0.12 },
} as const;
/**
 * Stops on screens narrower than the desktop layout (pixels). Upright: the panel sits under the dial, so the dial keeps clear of the
 * room each stop's panel takes at rest; the panel's height depends on its copy, so these are the tallest measured (EN at 360 px wide,
 * 2026-12-21) plus a small gap. The dial never gets less than `minDial` of height. Lying: the panel keeps to the left (see
 * dial.css) and the dial stands to its right (shares of the screen).
 */
const NARROW = { top: 82, side: 8, minDial: 240, lyingPanel: 0.58, switchBar: 70 } as const;
/** Room the panel takes at rest, per stop (camera keys 1..5: mode, entry, pattern, partner, ending). Re-measure when the copy changes. */
const PANEL_PX: readonly number[] = [370, 325, 410, 415, 430];
const panelRoom = (key: number, size: Size): number => Math.min(PANEL_PX[key - 1], size.height - NARROW.top - NARROW.minDial);

/** Largest zoom at which `bounds` fits the free part of the screen, centred there. */
function fitInto(bounds: Bounds, size: Size, free: Insets): Frame {
  const [freeWidth, freeHeight] = [size.width - free.left - free.right, size.height - free.top - free.bottom];
  const zoom = Math.min(DIAL_MAX_ZOOM, freeWidth / (bounds.maxX - bounds.minX), freeHeight / (bounds.maxY - bounds.minY));
  const [offsetX, offsetY] = [free.left + freeWidth / 2 - size.width / 2, size.height / 2 - (free.top + freeHeight / 2)];
  return { cx: (bounds.minX + bounds.maxX) / 2 - offsetX / zoom, cy: (bounds.minY + bounds.maxY) / 2 - offsetY / zoom, zoom };
}

function keyFrame(key: number, size: Size): Frame {
  const bounds = DIAL_BOUNDS[key];
  const isLying = size.width > size.height;
  if (key === 0) {
    const share = isDesktop(size) ? OPENING.desktop : isLying ? OPENING.landscape : OPENING.phone;
    return fitInto(bounds, size, { left: size.width * share.left, right: size.width * share.right, top: size.height * share.top, bottom: size.height * share.bottom });
  }
  if (isDesktop(size)) return fit(bounds, size, key, DIAL_MAX_ZOOM);
  if (isLying) return fitInto(bounds, size, { left: size.width * NARROW.lyingPanel, right: NARROW.side, top: NARROW.top, bottom: NARROW.switchBar });
  return fitInto(bounds, size, { left: NARROW.side, right: NARROW.side, top: NARROW.top, bottom: panelRoom(key, size) });
}

/** One subject, almost no camera: the frame holds on each stop and only pushes in or out a little between them. */
export function dialFrameAt(pos: number, size: Size): Frame {
  const key = dialKey(pos);
  const index = Math.min(DIAL_COUNT - 1, Math.floor(key));
  const t = key - index;
  const [from, to] = [keyFrame(index, size), keyFrame(index + 1, size)];
  return { cx: lerp(from.cx, to.cx, t), cy: lerp(from.cy, to.cy, t), zoom: Math.exp(lerp(Math.log(from.zoom), Math.log(to.zoom), t)) };
}
