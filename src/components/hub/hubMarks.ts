import type { AreaId } from "../../config/areas";
import type { ChipSpec } from "../story3d/scene/chipSpecs";
import { GEO, glow, group, part, type Stage } from "../story3d/scene/kit";
import { world } from "../story3d/scene/worldState";
import { walk } from "../story3d/path/walk";
import { marks } from "./worldFlow";
import { HUB_HOUSES, HUB_ORDER, mainHouse, roofOf } from "./world";

/**
 * The hub's pointers, as part of the map itself: a ring on the ground around the footprint of each house of an area, built from the
 * same shape as the house's mesh and drawn by the same camera, so it cannot drift from it. Labels are engine chips pinned above the
 * roof and projected every frame. All of it belongs to the bare hub: it fades as a story comes onto the map.
 */

/** The ring clears the corners of the footprint by this factor. */
const RING_ROOM = 1.12;
const LIFT = 0.08;
const FLAT: readonly [number, number, number] = [-Math.PI / 2, 0, 0];
const PULSE_SPEED = 3.4;
const FILL = { active: 0.3, next: 0.22, seen: 0.42 } as const;
const HIDDEN = 0.01;
const LABEL_RISE = 0.5;

const colorOf = (area: AreaId, fallback: string): string => getComputedStyle(document.documentElement).getPropertyValue(`--area-${area}`).trim() || fallback;

/** What is shown of each area's pointers (0..1 each): eased towards what the hub asks for, so nothing is switched on or off. */
type Shown = { active: number; next: number; seen: number };
const shown = Object.fromEntries(HUB_ORDER.map((area) => [area, { active: 0, next: 0, seen: 0 }])) as Record<AreaId, Shown>;
const EASE_RATE = 7;

function follow(delta: number): void {
  const step = Math.min(1, delta * EASE_RATE);
  HUB_ORDER.forEach((area) => {
    const isActive = marks.active === area;
    const isNext = !isActive && marks.next === area && marks.active === null;
    const target: Shown = { active: isActive ? 1 : 0, next: isNext ? 1 : 0, seen: marks.seen.includes(area) && !isActive && !isNext ? 1 : 0 };
    const now = shown[area];
    (Object.keys(target) as (keyof Shown)[]).forEach((key) => { now[key] += (target[key] - now[key]) * step; });
  });
}

/** How much of the bare hub shows: none while a story is on the map. */
const bareShare = (): number => 1 - Math.max(world.story, walk.share);

export function addHubMarks(stage: Stage): void {
  let last = 0;
  stage.onFrame((_pos, time) => {
    follow(last === 0 ? 0 : Math.min(0.1, time - last));
    last = time;
  });
  HUB_ORDER.forEach((area) => {
    const color = colorOf(area, stage.palette.thread);
    HUB_HOUSES[area].forEach((shape) => {
      const radius = (Math.hypot(shape.width, shape.depth) / 2) * RING_ROOM;
      const [edge, fill, lamp] = [glow(color, 0.99), glow(color, FILL.active), glow(stage.palette.lamp, FILL.seen)];
      const ring = part(GEO.ring, edge, { turn: FLAT });
      const disc = part(GEO.disc, fill, { turn: FLAT });
      const seen = part(GEO.disc, lamp, { turn: FLAT });
      const node = group([seen, disc, ring], [shape.x, shape.base + LIFT, shape.z]);
      node.scale.setScalar(radius);
      stage.root.add(node);
      stage.onFrame((_pos, time) => {
        const bare = bareShare();
        const { active, next, seen: watched } = shown[area];
        const pulse = 0.6 + 0.4 * Math.sin(time * PULSE_SPEED);
        const strength = bare * Math.max(active, next * pulse);
        const seenAmount = bare * watched;
        ring.visible = strength > HIDDEN;
        disc.visible = strength > HIDDEN;
        seen.visible = seenAmount > HIDDEN;
        edge.opacity = strength;
        fill.opacity = strength * (active >= next ? FILL.active : FILL.next);
        lamp.opacity = seenAmount * FILL.seen;
      });
    });
  });
}

const labelAt = (area: AreaId) => {
  const [x, y, z] = roofOf(mainHouse(area));
  return () => [x, y + LABEL_RISE, z] as const;
};
/** Two labels per area, above the roof of its main house: its name while it is pointed at, "next: name" while it is offered. */
export const HUB_CHIPS: readonly ChipSpec[] = HUB_ORDER.flatMap((area): ChipSpec[] => [
  { id: `hub-${area}`, isFree: true, anchor: labelAt(area), amount: () => shown[area].active * bareShare() },
  { id: `hubnext-${area}`, isFree: true, anchor: labelAt(area), amount: () => shown[area].next * bareShare() },
]);
