import type { Group } from "three";
import { GEO, group, lit, part } from "../../scene/kit";
import { SKIN_COLOR } from "./colors";

/** A low-poly person: capsule body and a head. `size` 1 is an adult. */
export function person(color: string, size = 1): Group {
  return group([
    part(GEO.body, lit(color), { at: [0, 0.6 * size, 0], scale: 2.4 * size }),
    part(GEO.orb, lit(SKIN_COLOR), { at: [0, 1.48 * size, 0], scale: 0.3 * size }),
  ]);
}
