import { GEO, group, lit, part, type Stage } from "./kit";
import { dusk } from "./lights";
import { BOAT_COLOR, TRAIN_COLOR, WINDOW_LIT_COLOR } from "./palette";
import { PATHS, SEA_LEVEL, fromMap, groundY, samplePath } from "./terrain";

/** Idle life of the region: a train on the coastal line and two boats, so the map moves before the first scroll. */

const TRAIN = { cars: 3, gap: 1.9, speed: 4.2, length: 1.6, lift: 0.5 } as const;
const BOATS: readonly (readonly [number, number, number])[] = [[-8, 25, 0], [22, 23, 2.1]];
const BOAT_DRIFT = { range: 5, speed: 0.12, bob: 0.08 } as const;

const RAIL = samplePath(PATHS.find((path) => path.id === "rail")?.points ?? []).map(([u, v]) => {
  const [x, z] = fromMap(u, v);
  return [x, groundY(x, z), z] as const;
});
const STEP = 0.7;
const RAIL_LENGTH = (RAIL.length - 1) * STEP;

/** Position and heading at a distance along the railway (the samples are evenly spaced). */
function railAt(distance: number): { at: readonly [number, number, number]; heading: number } {
  const wrapped = ((distance % RAIL_LENGTH) + RAIL_LENGTH) % RAIL_LENGTH;
  const index = Math.min(RAIL.length - 2, Math.floor(wrapped / STEP));
  const t = wrapped / STEP - index;
  const [from, to] = [RAIL[index], RAIL[index + 1]];
  return {
    at: [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t],
    heading: Math.atan2(to[0] - from[0], to[2] - from[2]),
  };
}

export function addTraffic(stage: Stage): void {
  const cars = Array.from({ length: TRAIN.cars }, (_, index) => group([
    part(GEO.box, lit(index === 0 ? TRAIN_COLOR : "#ffffff"), { at: [0, TRAIN.lift, 0], scale: [0.7, 0.7, TRAIN.length] }),
    part(GEO.box, lit(WINDOW_LIT_COLOR), { at: [0, TRAIN.lift + 0.12, 0], scale: [0.74, 0.2, TRAIN.length * 0.7] }),
  ]));
  const boats = BOATS.map(([u, v]) => {
    const [x, z] = fromMap(u, v);
    return group([
      part(GEO.box, lit(BOAT_COLOR), { at: [0, 0.18, 0], scale: [1.5, 0.36, 0.6] }),
      part(GEO.pyramid, lit("#f7f3ff"), { at: [0, 1.05, 0], scale: [0.16, 1.4, 1] }),
    ], [x, SEA_LEVEL, z]);
  });
  stage.root.add(...cars, ...boats);
  stage.onFrame((pos, time) => {
    cars.forEach((car, index) => {
      const { at, heading } = railAt(time * TRAIN.speed - index * TRAIN.gap);
      car.position.set(...at);
      car.rotation.y = heading;
    });
    boats.forEach((boat, index) => {
      const [u, v, phase] = BOATS[index];
      const [x, z] = fromMap(u + Math.sin(time * BOAT_DRIFT.speed + phase) * BOAT_DRIFT.range, v);
      boat.position.set(x, SEA_LEVEL + Math.sin(time * 1.3 + phase) * BOAT_DRIFT.bob, z);
      boat.visible = dusk(pos) < 0.9;
    });
  });
}
