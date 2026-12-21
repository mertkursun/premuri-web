import type { Vec3 } from "../scene/layout";
import { CHAIR, CRIB, TABLE } from "./room";

/* Pure positions (no three.js): the label layer reads them without pulling the 3D chunk in. */

/** Where everyone is. The story position is in section units: stop k is held from about k - 0.55 to k. */
export const SPOT = {
  seat: [CHAIR.at[0], 0.5, CHAIR.at[2] + 0.35] as Vec3,
  arms: [CHAIR.at[0] + 0.2, 1.75, CHAIR.at[2] + 0.95] as Vec3,
  cribside: [-1.9, 0, -1.7] as Vec3,
  inCrib: [CRIB.at[0], CRIB.legs + 0.42, CRIB.at[2]] as Vec3,
  parent: [-0.7, 0, 0.9] as Vec3,
  grandma: [-1.9, 0, -3.5] as Vec3,
  closing: [[-1.8, 0, -1.0], [0.7, 0, -1.5], [-1.9, 0, -3.6]] as Vec3[],
} as const;

/** Where each stop's small event happens. */
export const AT = {
  note: [-1.45, 3.3, -3.9] as Vec3,
  voice: [SPOT.seat[0] + 0.3, 3.0, SPOT.seat[2] + 0.3] as Vec3,
  clock: [-2.0, 2.7, -1.0] as Vec3,
  phone: [SPOT.parent[0] + 0.95, 1.9, SPOT.parent[2] - 0.35] as Vec3,
  fever: [-1.35, 3.45, -0.7] as Vec3,
  card: [2.1, 2.5, -2.9] as Vec3,
  tasks: [SPOT.parent[0] + 1.05, 2.1, SPOT.parent[2] - 0.4] as Vec3,
  prep: [1.9, 2.6, -2.6] as Vec3,
  visit: [-0.3, 3.1, -2.3] as Vec3,
  bowl: [TABLE.at[0], TABLE.height, TABLE.at[2]] as Vec3,
  solids: [2.4, 2.9, -2.4] as Vec3,
} as const;
