import type { Size } from "../story3d/scene/rig";
import { PACE } from "./pace";
import { viewOf, type HubView, type Spot } from "./world";

/**
 * The hub camera's one move: from a spot to another, eased. A module-level store (no three.js, no React) so the flat drawing and the
 * WebGL scene read the same flight and stay in step.
 */
interface Flight { from: Spot; to: Spot; startedAt: number; duration: number }

const flight: Flight = { from: "hub", to: "hub", startedAt: -Infinity, duration: 1 };
const listeners = new Set<() => void>();

export const FLIGHT_MS = { launch: 950 * PACE, back: 1200 * PACE } as const;

/** Starts a flight now. `duration` 0 jumps. */
export function fly(from: Spot, to: Spot, duration: number): void {
  Object.assign(flight, { from, to, startedAt: performance.now(), duration: Math.max(1, duration) });
  listeners.forEach((listener) => listener());
}
export function onFlight(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const progress = (now: number): number => Math.min(1, Math.max(0, (now - flight.startedAt) / flight.duration));
/** How far the current flight has got (0..1, linear in time). */
export const flightProgress = (now: number): number => progress(now);
export const isFlying = (now: number): boolean => progress(now) < 1;
/** How much the camera is at a spot (0..1): 1 resting there, eased while flying to or from it, 0 elsewhere. */
export function shareOf(spot: Spot, now: number): number {
  if (flight.to === spot) return flight.from === spot ? 1 : ease(progress(now));
  return flight.from === spot ? 1 - ease(progress(now)) : 0;
}
/** The scroll-driven way home from a story's house: `pull` 0..1 from the close shot to the hub's frame. */
export const pullOut = (from: Spot, size: Size, pull: number): HubView => mixView(viewOf(from, size), viewOf("hub", size), ease(Math.min(1, Math.max(0, pull))));
/** Where the camera rests or is heading. */
export const destination = (): Spot => flight.to;
export const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** A view between two views (`t` 0..1, already eased): position and haze linear, zoom geometric. */
export function mixView(from: HubView, to: HubView, t: number): HubView {
  const mix = (a: number, b: number): number => a + (b - a) * t;
  return { cx: mix(from.cx, to.cx), cy: mix(from.cy, to.cy), zoom: Math.exp(mix(Math.log(from.zoom), Math.log(to.zoom))), haze: mix(from.haze, to.haze) };
}

/** The view at a moment (milliseconds on the `performance.now()` clock). */
export function viewAt(size: Size, now: number): HubView {
  const t = ease(progress(now));
  const to = viewOf(flight.to, size);
  return t >= 1 ? to : mixView(viewOf(flight.from, size), to, t);
}
