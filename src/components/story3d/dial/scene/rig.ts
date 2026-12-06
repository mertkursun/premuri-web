import { DirectionalLight, Group, HemisphereLight } from "three";
import type { Stage } from "../../scene/kit";
import { DIAL, LEAN } from "../world";

/** What the builders of the dial scene share: the leaning frame the dial stands in. */
export interface DialRig {
  /** Dial terms: x to the right, y up, z out of the face. Sways a few degrees; everything of the scene lives in it. */
  frame: Group;
}

const rigs = new WeakMap<Stage, DialRig>();
/** Idle orbit of the dial, in radians. */
const SWAY = { yaw: 0.07, pitch: 0.025, speed: 0.32 } as const;

export function rigOf(stage: Stage): DialRig {
  const known = rigs.get(stage);
  if (known) return known;
  /* Turned to face the camera, then leaned back a little so the rim shows its depth. */
  const turn = new Group();
  turn.rotation.y = Math.PI / 4;
  const frame = new Group();
  frame.position.y = DIAL.centre;
  turn.add(frame);
  const fill = new HemisphereLight("#ffffff", "#b8b4ea", 2.1);
  const key = new DirectionalLight("#ffffff", 1.5);
  key.position.set(-7, 16, 14);
  turn.add(fill, key);
  stage.root.add(turn);
  const rig: DialRig = { frame };
  stage.onFrame((_, time) => {
    frame.rotation.set(-LEAN + Math.sin(time * SWAY.speed * 0.8) * SWAY.pitch, Math.sin(time * SWAY.speed) * SWAY.yaw, 0);
  });
  rigs.set(stage, rig);
  return rig;
}
