import type { Vec3 } from "../scene/layout";

/** Places beside and on the dial (no three.js): the scene puts its small things there and the labels point at them. */

/** Where the things of the cycle story sit (dial terms); the labels use the same places. */
export const CYCLE_AT = {
  log: [2.8, 2.85, 0.5], mode: [-3.45, 2.9, 0.45], summary: [1.75, -1.55, 0.7], partner: [-3.4, 3.3, 0.45], reminder: [-3.4, -3.3, 0.5], storage: [3.15, -3.45, 0.5],
} as const satisfies Record<string, Vec3>;
