import { Group, Matrix4, Vector3 } from "three";
import type { Vec3 } from "./layout";
import { FACING } from "./view";

/** Helpers for flat things that face the camera, shared by the stories built on a SceneSpec. */

export const HIDDEN = 0.01;

/** A group whose XY plane faces the camera (x right, y up on screen); the camera never rotates, so this is constant. */
export function facing(at: Vec3): Group {
  const node = new Group();
  node.rotation.order = "YXZ";
  node.rotation.set(...FACING);
  node.position.set(...at);
  return node;
}

/** Turns a surface built for the AI signature (text along local z, lines stacked along local x, normal y) upright inside a `facing` group. */
const UPRIGHT = new Matrix4().makeBasis(new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(-1, 0, 0));
export function upright(): Group {
  const node = new Group();
  node.quaternion.setFromRotationMatrix(UPRIGHT);
  return node;
}

/** Shows a node scaled by an amount (0 hides it). */
export function show(node: Group, amount: number, size = 1): void {
  node.visible = amount > HIDDEN;
  if (node.visible) node.scale.setScalar(amount * size);
}
