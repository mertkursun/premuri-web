import type { Group } from "three";
import { ramp } from "../timeline";
import { GEO, glow, part } from "./kit";

/** The one look of everything AI does, on every story: a sheet of light sweeps once, then lines of text write themselves. */

const HIDDEN = 0.01;
/** Width of the surface the signature plays on (local z), in world units. */
export const AI_SPAN = 1.72;

/** Part one: a sheet of light that sweeps over the surface once (local x, from -1.1 to 1.1). */
export function scanLight(parent: Group, color: string): (event: number, from: number, to: number) => void {
  const material = glow(color, 0.5);
  const sheet = part(GEO.box, material, { at: [0, 0.8, 0], scale: [0.07, 1.6, AI_SPAN + 0.1] });
  parent.add(sheet);
  return (event, from, to) => {
    const t = (event - from) / (to - from);
    sheet.visible = t > 0 && t < 1;
    sheet.position.x = -1.1 + 2.2 * t;
    material.opacity = 0.6 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
  };
}

/** Part two: lines of text that write themselves, left to right (white on a coloured surface, the AI colour on paper). */
export function textLines(parent: Group, color: string, lengths: readonly number[], x: number, y = 0.03): (amount: number) => void {
  const left = AI_SPAN / 2 - 0.2;
  const lines = lengths.map((length, index) => {
    const line = part(GEO.box, glow(color), { at: [x + index * 0.2, y, 0], scale: [0.09, 0.04, length] });
    parent.add(line);
    return { line, length };
  });
  return (amount) => lines.forEach(({ line, length }, index) => {
    const grown = ramp(amount, index / lines.length, (index + 1) / lines.length);
    line.visible = grown > HIDDEN;
    line.scale.z = Math.max(HIDDEN, length * grown);
    line.position.z = left - (length * grown) / 2;
  });
}
