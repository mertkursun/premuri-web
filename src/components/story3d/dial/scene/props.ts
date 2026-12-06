import { Group } from "three";
import { scanLight, textLines } from "../../scene/aiSignature";
import { upright } from "../../scene/facing";
import { GEO, glow, part } from "../../scene/kit";
import type { Vec3 } from "../../scene/layout";
import { PAPER_COLOR } from "./colors";

/** Small things that appear in front of the dial. All positions are in dial terms (x right, y up, z out of the face). */

export interface Card {
  node: Group;
  /** The AI light sweeping the card once. */
  scan: (event: number, from: number, to: number) => void;
  /** Lines of text writing themselves. */
  write: (amount: number) => void;
}

/** A paper card on which the shared AI signature can play. */
export function card(at: Vec3, aiColor: string, lines: readonly number[], size = 1): Card {
  const sheet = upright();
  sheet.add(part(GEO.box, glow(PAPER_COLOR), { scale: [1.5, 0.05, 1.9] }));
  sheet.scale.setScalar(size);
  const node = new Group();
  node.add(sheet);
  node.position.set(...at);
  return { node, scan: scanLight(sheet, aiColor), write: textLines(sheet, aiColor, lines, -0.35, 0.05) };
}

/** Point on the way from one place to another that lifts off the face in between. */
export function hop(from: Vec3, to: Vec3, t: number, lift = 0.9): Vec3 {
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t + Math.sin(Math.PI * t) * lift];
}
