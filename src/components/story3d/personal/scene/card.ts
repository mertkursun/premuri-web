import { GEO, glow, group, lit, part, type Stage } from "../../scene/kit";
import { ramp } from "../../timeline";
import { MOMENT } from "../stops";
import { PAPER_COLOR, readRingPalette } from "./colors";
import { HIDDEN, dayOf, onTile, present } from "./props";

/** Card lying on the tile: local x runs toward the viewer, z to the viewer's left. */
const CARD = { x: 0.4, width: 1.05, length: 1.6, thickness: 0.05 } as const;
const QR = { z: 0.36, cells: 3, pitch: 0.2, cell: 0.13 } as const;
/** Which cells of the 3 x 3 code are printed. */
const QR_PATTERN: readonly number[] = [1, 1, 0, 1, 0, 1, 0, 1, 1];
const FINDER = { wide: 0.72, tight: 0.4, arm: 0.2, bar: 0.045, y: 0.14 } as const;
const PHONE = { x: -0.78, height: 1.5, width: 0.86, depth: 0.1 } as const;

/** Four corner brackets of a camera viewfinder, lying flat; `set` moves them `half` away from the centre. */
function viewfinder(color: string): { node: ReturnType<typeof group>; set: (half: number) => void } {
  const material = glow(color);
  const corners = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([sx, sz]) => ({
    sx, sz,
    node: group([
      part(GEO.box, material, { at: [(-sx * FINDER.arm) / 2, 0, 0], scale: [FINDER.arm, FINDER.bar, FINDER.bar] }),
      part(GEO.box, material, { at: [0, 0, (-sz * FINDER.arm) / 2], scale: [FINDER.bar, FINDER.bar, FINDER.arm] }),
    ]),
  }));
  return {
    node: group(corners.map(({ node }) => node), [CARD.x, FINDER.y, QR.z]),
    set: (half) => corners.forEach(({ sx, sz, node }) => node.position.set(sx * half, 0, sz * half)),
  };
}

/**
 * Day 21: the emergency card lies on the tile with its QR code. Another phone stands behind it; its viewfinder closes on
 * the code and the card's essentials come up on that phone's screen. Not an AI stop: no scan sheet, no self-writing text.
 */
export function addCard(stage: Stage): void {
  const palette = readRingPalette();
  const anchor = onTile(stage, dayOf("card"));
  const ink = lit(palette.ink);
  const cells = QR_PATTERN.flatMap((isOn, index) => {
    if (!isOn) return [];
    const [row, column] = [Math.floor(index / QR.cells) - 1, (index % QR.cells) - 1];
    return [part(GEO.box, ink, { at: [CARD.x + row * QR.pitch, CARD.thickness, QR.z + column * QR.pitch], scale: [QR.cell, 0.03, QR.cell] })];
  });
  const card = group([
    part(GEO.box, lit(PAPER_COLOR), { at: [CARD.x, CARD.thickness / 2, 0], scale: [CARD.width, CARD.thickness, CARD.length] }),
    part(GEO.box, lit(palette.alert), { at: [CARD.x - CARD.width / 2 + 0.11, CARD.thickness, 0], scale: [0.2, 0.02, CARD.length] }),
    ...cells,
    ...[0.1, 0.3].map((x) => part(GEO.box, ink, { at: [CARD.x + x - 0.1, CARD.thickness, -0.38], scale: [0.07, 0.02, 0.55] })),
  ]);
  const finder = viewfinder(palette.okay);
  const rows = [palette.alert, palette.arcs[0], palette.okay].map((color, index) =>
    part(GEO.box, glow(color), { at: [PHONE.depth / 2 + 0.03, PHONE.height * (0.74 - index * 0.24), 0], scale: [0.02, 0.2, PHONE.width - 0.26] }));
  const phone = group([
    part(GEO.box, ink, { at: [0, PHONE.height / 2, 0], scale: [PHONE.depth, PHONE.height, PHONE.width] }),
    part(GEO.box, glow(PAPER_COLOR), { at: [PHONE.depth / 2 + 0.01, PHONE.height / 2, 0], scale: [0.02, PHONE.height - 0.14, PHONE.width - 0.1] }),
    ...rows,
  ], [PHONE.x, 0, 0]);
  const scene = group([card, finder.node, phone]);
  anchor.add(scene);
  present(stage, scene, "card", (event, time) => {
    const raised = ramp(event, 0.05, 0.25);
    phone.visible = raised > HIDDEN;
    phone.position.y = (1 - raised) * -PHONE.height;
    const aimed = ramp(event, 0.2, MOMENT.scanned);
    const read = ramp(event, MOMENT.scanned, MOMENT.scanned + 0.08);
    finder.node.visible = aimed > HIDDEN && event < 0.95;
    finder.set((FINDER.wide + (FINDER.tight - FINDER.wide) * aimed) * (1 + (1 - read) * 0.05 * Math.sin(time * 6)));
    rows.forEach((row, index) => {
      const shown = ramp(event, MOMENT.scanned + 0.06 + index * 0.1, MOMENT.scanned + 0.16 + index * 0.1);
      row.visible = shown > HIDDEN;
      row.scale.z = Math.max(HIDDEN, (PHONE.width - 0.26) * shown);
    });
  });
}
