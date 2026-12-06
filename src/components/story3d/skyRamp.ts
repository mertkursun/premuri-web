/**
 * The sky between the hub's morning and wherever the story is (no three.js): used by the CSS sky and by the scene's haze, so both pass
 * through the same colours. A straight mix of night and morning is a dead grey-brown; a dark sky therefore returns to day the way a
 * dawn does: navy, indigo, rose, day. A sky that is already light takes the straight way.
 */
export type Rgb = readonly [number, number, number];

export const toRgb = (hex: string): Rgb => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255) as unknown as Rgb;
const lerp3 = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const luma = ([r, g, b]: Rgb): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Waypoints of a dawn (shares of the way from day to the story's sky) and how strongly a fully dark sky is pulled onto them. */
const ROSE_AT = 0.38;
const INDIGO_AT = 0.72;
const PULL = 0.9;

export interface Dawn { day: Rgb; rose: Rgb; indigo: Rgb }

/** Sky colour at `share` (0 = the hub's day, 1 = the story's own sky `target`). */
export function blendSky({ day, rose, indigo }: Dawn, target: Rgb, share: number): Rgb {
  if (share <= 0) return day;
  if (share >= 1) return target;
  const dark = Math.min(1, Math.max(0, (luma(day) - luma(target)) / luma(day))) * PULL;
  const first = lerp3(lerp3(day, target, ROSE_AT), rose, dark);
  const second = lerp3(lerp3(day, target, INDIGO_AT), indigo, dark);
  if (share < ROSE_AT) return lerp3(day, first, share / ROSE_AT);
  if (share < INDIGO_AT) return lerp3(first, second, (share - ROSE_AT) / (INDIGO_AT - ROSE_AT));
  return lerp3(second, target, (share - INDIGO_AT) / (1 - INDIGO_AT));
}

export const toCss = ([r, g, b]: Rgb): string => `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`;
