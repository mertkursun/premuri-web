import type { Group, MeshBasicMaterial } from "three";
import { GEO, glow, lit, part, type Stage } from "../../scene/kit";
import { MOBILE, ROOM, figureFront, figurePoint } from "../room";
import { BABY_STOPS } from "../stops";
import { PAPER_COLOR, WOOD_COLOR, readRoomPalette, type RoomPalette } from "./colors";
import { facing } from "../../scene/facing";

type Shape = (palette: RoomPalette, tint: (color: string) => MeshBasicMaterial) => readonly ReturnType<typeof part>[];
const QUARTER = Math.PI / 4;

/** One hanging figure per stop, in story order: flat, friendly shapes that face the camera. */
const SHAPES: readonly Shape[] = [
  /* Night feed: the moon. */
  (palette, tint) => [part(GEO.disc, tint(palette.lamp), { scale: 0.3 }), part(GEO.disc, tint(PAPER_COLOR), { at: [0.1, 0.08, 0.01], scale: 0.2 })],
  /* Sleep: a cloud. */
  (_, tint) => [[-0.2, -0.02, 0.19], [0.02, 0.07, 0.26], [0.24, -0.03, 0.18]].map(([x, y, size]) => part(GEO.disc, tint(PAPER_COLOR), { at: [x, y, 0], scale: size })),
  /* Morning handover: the sun. */
  (palette, tint) => [part(GEO.disc, tint(palette.lamp), { scale: 0.22 }), part(GEO.ring, tint(palette.lamp), { scale: 0.34 })],
  /* Grandma: a heart. */
  (palette, tint) => [
    part(GEO.disc, tint(palette.area), { at: [-0.13, 0.08, 0], scale: 0.17 }), part(GEO.disc, tint(palette.area), { at: [0.13, 0.08, 0], scale: 0.17 }),
    part(GEO.box, tint(palette.area), { at: [0, -0.06, 0], scale: [0.32, 0.32, 0.01], turn: [0, 0, QUARTER] }),
  ],
  /* Tasks: a ticked box. */
  (palette, tint) => [
    part(GEO.box, tint(PAPER_COLOR), { scale: [0.46, 0.46, 0.01] }),
    part(GEO.box, tint(palette.okay), { at: [-0.06, -0.04, 0.01], scale: [0.14, 0.06, 0.01], turn: [0, 0, -QUARTER] }),
    part(GEO.box, tint(palette.okay), { at: [0.07, 0.03, 0.01], scale: [0.28, 0.06, 0.01], turn: [0, 0, QUARTER] }),
  ],
  /* Fever night: a drop. */
  (palette, tint) => [
    part(GEO.disc, tint(palette.blue), { at: [0, -0.07, 0], scale: 0.2 }),
    part(GEO.box, tint(palette.blue), { at: [0, 0.07, 0], scale: [0.27, 0.27, 0.01], turn: [0, 0, QUARTER] }),
  ],
  /* Vaccine: a shield. */
  (palette, tint) => [
    part(GEO.box, tint(palette.okay), { at: [0, 0.1, 0], scale: [0.46, 0.3, 0.01] }),
    part(GEO.box, tint(palette.okay), { at: [0, -0.05, 0], scale: [0.325, 0.325, 0.01], turn: [0, 0, QUARTER] }),
    part(GEO.box, tint(PAPER_COLOR), { at: [0, 0.05, 0.01], scale: [0.2, 0.06, 0.01] }),
  ],
  /* Growth: a star. */
  (palette, tint) => [0, 1, 2, 3].map((index) => part(GEO.box, tint(palette.blue), { scale: [0.62, 0.11, 0.01], turn: [0, 0, index * QUARTER] })),
  /* The check-up: a list of questions. */
  (palette, tint) => [
    part(GEO.box, tint(PAPER_COLOR), { scale: [0.44, 0.56, 0.01] }),
    ...[0.14, 0, -0.14].map((y) => part(GEO.box, tint(palette.area), { at: [0, y, 0.01], scale: [0.28, 0.06, 0.01] })),
  ],
  /* The check-up: a speech bubble (the recorded visit). */
  (palette, tint) => [
    part(GEO.disc, tint(palette.ai), { scale: 0.27 }),
    part(GEO.box, tint(palette.ai), { at: [-0.16, -0.2, 0], scale: [0.14, 0.14, 0.01], turn: [0, 0, QUARTER] }),
    ...[-0.1, 0, 0.1].map((x) => part(GEO.disc, tint(PAPER_COLOR), { at: [x, 0, 0.01], scale: 0.035 })),
  ],
  /* The first bowl: a bowl and a spoon. */
  (palette, tint) => [
    part(GEO.disc, tint(palette.lamp), { at: [0, -0.04, 0], scale: [0.3, 0.18, 1] }),
    part(GEO.box, tint(palette.lamp), { at: [0, 0.05, 0], scale: [0.6, 0.06, 0.01] }),
    part(GEO.box, tint(palette.area), { at: [0.18, 0.2, 0.01], scale: [0.05, 0.3, 0.01], turn: [0, 0, -0.5] }),
  ],
  /* Closing: the brand ring. */
  (palette, tint) => [part(GEO.ring, tint(palette.ai), { scale: 0.27 }), part(GEO.disc, tint(palette.ai), { scale: 0.09 })],
];

/** The crib mobile: the story's stop indicator. It turns with the scroll; the current stop's figure comes to the front, lowers and lights. */
export function addMobile(stage: Stage): void {
  const palette = readRoomPalette();
  const wood = lit(WOOD_COLOR);
  const [hx, hy, hz] = MOBILE.hub;
  const reach = hx + ROOM.half;
  stage.root.add(
    part(GEO.box, wood, { at: [hx - reach / 2, hy + 0.5, hz], scale: [reach, 0.1, 0.1] }),
    part(GEO.box, wood, { at: [hx, hy + 0.25, hz], scale: [0.05, 0.5, 0.05] }),
    part(GEO.ring, wood, { at: [hx, hy, hz], turn: [Math.PI / 2, 0, 0], scale: MOBILE.radius }),
  );
  const figures = BABY_STOPS.map((_, index) => {
    const materials: MeshBasicMaterial[] = [];
    const tint = (color: string): MeshBasicMaterial => {
      const material = glow(color, 0.99);
      materials.push(material);
      return material;
    };
    const node: Group = facing([0, 0, 0]);
    const halo = part(GEO.disc, glow(palette.lamp, 0.3), { at: [0, 0, -0.03], scale: 0.5 });
    node.add(halo, ...SHAPES[index](palette, tint));
    const cord = part(GEO.box, wood, { scale: [0.025, 1, 0.025] });
    stage.root.add(node, cord);
    return { node, cord, halo, materials };
  });
  stage.onFrame((pos, time) => figures.forEach(({ node, cord, halo, materials }, index) => {
    const front = figureFront(index, pos);
    const [x, y, z] = figurePoint(index, pos);
    const sway = Math.sin(time * 0.9 + index * 1.7) * 0.03;
    node.position.set(x + sway, y, z - sway);
    node.scale.setScalar(1 + front * 0.45);
    materials.forEach((material) => { material.opacity = 0.5 + 0.49 * front; });
    halo.visible = front > 0.02;
    (halo.material as MeshBasicMaterial).opacity = 0.34 * front;
    const length = hy - y - 0.3;
    cord.position.set(x, y + 0.3 + length / 2, z);
    cord.scale.y = length;
  }));
}
