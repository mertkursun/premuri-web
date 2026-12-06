import type { Group, Object3D } from "three";
import { GEO, glow, group, part, type Stage } from "./kit";
import type { Vec3 } from "./layout";
import { FACING } from "./view";
import { world } from "./worldState";

/** Flat icon parts for the event badges, built from boxes and a disc; unlit so they read at any hour. */

const GLYPH_LIFT = 0.03;
const STROKE = 0.13;
const HIDDEN = 0.001;
const BOB_HEIGHT = 0.08;
const BOB_SPEED = 1.6;

interface BarOptions { x?: number; y?: number; width: number; height: number; turn?: number; color: string }

export const bar = ({ x = 0, y = 0, width, height, turn = 0, color }: BarOptions): Object3D =>
  part(GEO.box, glow(color), { at: [x, y, GLYPH_LIFT], scale: [width, height, 0.02], turn: [0, 0, turn] });

/** Round badge with a glyph on top. */
export const badge = (color: string, glyph: readonly Object3D[], radius = 0.5): Group =>
  group([part(GEO.disc, glow(color), { scale: radius }), ...glyph]);

export const check = (color: string): Object3D[] => [
  bar({ x: -0.16, y: -0.09, width: 0.24, height: STROKE, turn: -Math.PI / 4, color }),
  bar({ x: 0.07, y: 0, width: 0.44, height: STROKE, turn: Math.PI / 4, color }),
];

export const plus = (color: string, size = 0.46): Object3D[] => [
  bar({ width: size, height: STROKE, color }),
  bar({ width: STROKE, height: size, color }),
];

/** Exclamation mark: a heads-up, not an alarm (drawn in ink on the warm lamp colour). */
export const notice = (color: string): Object3D[] => [
  bar({ y: 0.08, width: STROKE, height: 0.36, color }),
  bar({ y: -0.24, width: STROKE, height: STROKE, color }),
];

/** Two-tone capsule. */
export function pill(color: string, paper: string): Object3D[] {
  const capsule = group([bar({ x: -0.13, width: 0.26, height: 0.22, color }), bar({ x: 0.13, width: 0.26, height: 0.22, color: paper })]);
  capsule.rotation.z = Math.PI / 5;
  return [capsule];
}

/** Heartbeat trace: flat, spike up, spike down, flat. */
export const heartbeat = (color: string): Object3D[] => [
  bar({ x: -0.27, width: 0.16, height: 0.08, color }),
  bar({ x: -0.13, y: 0.1, width: 0.3, height: 0.08, turn: 1.15, color }),
  bar({ x: 0.03, y: 0, width: 0.5, height: 0.08, turn: -1.25, color }),
  bar({ x: 0.17, y: -0.1, width: 0.28, height: 0.08, turn: 1.15, color }),
  bar({ x: 0.3, width: 0.12, height: 0.08, color }),
];

/** A sheet of paper with text lines. */
export function sheet(paper: string, line: string, width = 0.7, height = 0.9): Group {
  return group([
    part(GEO.box, glow(paper), { scale: [width, height, 0.02] }),
    ...[0.24, 0.06, -0.12].map((y, index) => bar({ x: index === 2 ? -0.08 : 0, y, width: index === 2 ? width * 0.45 : width * 0.68, height: 0.07, color: line })),
  ]);
}

interface PopOptions {
  at: Vec3;
  /** Scale (0 hides it) at a story position; `time` is seconds, for looping motion. */
  amount: (pos: number, time: number) => number;
  /** Where it is at a story position, for things that travel; defaults to `at`. */
  travel?: (pos: number) => Vec3;
  /** Flat icon that faces the camera and bobs gently. */
  isIcon?: boolean;
}

/** Adds a small prop whose size and place are a pure function of the story position. */
export function pop(stage: Stage, { at, amount, travel, isIcon = false }: PopOptions, child: Object3D): void {
  const root = group([child], at);
  if (isIcon) child.rotation.set(FACING[0], FACING[1], FACING[2], "YXZ");
  root.visible = false;
  stage.root.add(root);
  stage.onFrame((pos, time) => {
    const scale = amount(pos, time) * world.story;
    root.visible = scale > HIDDEN;
    if (!root.visible) return;
    const [x, y, z] = travel ? travel(pos) : at;
    root.position.set(x, y + (isIcon ? Math.sin(time * BOB_SPEED + x) * BOB_HEIGHT : 0), z);
    root.scale.setScalar(scale);
  });
}
