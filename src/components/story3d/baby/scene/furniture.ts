import { GEO, glow, group, lit, part, type Stage } from "../../scene/kit";
import { CALENDAR, CHAIR, CRIB, RULER, TABLE, lampGlow, onLeftWall, onRightWall } from "../room";
import { BEDDING_COLOR, CHAIR_COLOR, CHAIR_SHADE_COLOR, PAPER_COLOR, TRIM_COLOR, WOOD_COLOR, readRoomPalette } from "./colors";

const SLATS = 6;
const TICKS = 9;

function crib(): ReturnType<typeof group> {
  const wood = lit(WOOD_COLOR);
  const [halfW, halfL] = [CRIB.width / 2, CRIB.length / 2];
  const post = (x: number, z: number, height: number = CRIB.height) => part(GEO.box, wood, { at: [x, height / 2, z], scale: [0.14, height, 0.14] });
  const slats = Array.from({ length: SLATS }, (_, index) => post(halfW, -halfL + ((index + 1) * CRIB.length) / (SLATS + 1), CRIB.height - 0.1));
  return group([
    part(GEO.box, lit(BEDDING_COLOR), { at: [0, CRIB.legs + 0.15, 0], scale: [CRIB.width, 0.3, CRIB.length] }),
    post(-halfW, -halfL, CRIB.height + 0.3), post(-halfW, halfL, CRIB.height + 0.3), post(halfW, -halfL), post(halfW, halfL),
    ...slats,
    part(GEO.box, wood, { at: [halfW, CRIB.height, 0], scale: [0.14, 0.12, CRIB.length] }),
    part(GEO.box, wood, { at: [-halfW, CRIB.height + 0.2, 0], scale: [0.14, 0.9, CRIB.length] }),
    part(GEO.box, wood, { at: [0, CRIB.height - 0.25, -halfL], scale: [CRIB.width, 0.9, 0.14] }),
    part(GEO.box, wood, { at: [0, CRIB.height - 0.25, halfL], scale: [CRIB.width, 0.9, 0.14] }),
  ], CRIB.at);
}

function armchair(): ReturnType<typeof group> {
  const [seat, shade] = [lit(CHAIR_COLOR), lit(CHAIR_SHADE_COLOR)];
  const arm = (x: number) => part(GEO.box, shade, { at: [x, CHAIR.seat * 0.75, 0.1], scale: [0.36, CHAIR.seat * 1.5, CHAIR.depth] });
  return group([
    part(GEO.box, seat, { at: [0, CHAIR.seat / 2, 0.15], scale: [CHAIR.width - 0.5, CHAIR.seat, CHAIR.depth] }),
    part(GEO.box, seat, { at: [0, CHAIR.back / 2, -CHAIR.depth / 2 + 0.2], scale: [CHAIR.width - 0.3, CHAIR.back, 0.45] }),
    arm(-CHAIR.width / 2 + 0.1), arm(CHAIR.width / 2 - 0.1),
  ], CHAIR.at);
}

/** Crib, armchair, the side table with the night lamp, the wall calendar's sheet and the height ruler. */
export function addFurniture(stage: Stage): void {
  const palette = readRoomPalette();
  const bulb = glow(palette.lamp, 0.99);
  const ruler = Array.from({ length: TICKS }, (_, index) =>
    part(GEO.box, lit(palette.ink), { at: onLeftWall(RULER.z + (index % 2 === 0 ? 0 : 0.06), 0.5 + index * 0.45, 0.06), scale: [0.02, 0.035, index % 2 === 0 ? RULER.width * 0.7 : RULER.width * 0.4] }));
  stage.root.add(
    crib(), armchair(),
    group([
      part(GEO.box, lit(WOOD_COLOR), { at: [0, TABLE.height / 2, 0], scale: [TABLE.size, TABLE.height, TABLE.size] }),
      part(GEO.post, lit(TRIM_COLOR), { at: [0, TABLE.height + 0.35, 0], scale: [0.12, 0.7, 0.12] }),
      part(GEO.orb, bulb, { at: [0, TABLE.height + 0.95, 0], scale: 0.34 }),
    ], TABLE.at),
    part(GEO.box, lit(PAPER_COLOR), { at: onRightWall(CALENDAR.x, CALENDAR.y, 0.04), scale: [CALENDAR.width, CALENDAR.height, 0.05] }),
    part(GEO.box, lit(palette.area), { at: onRightWall(CALENDAR.x, CALENDAR.y + CALENDAR.height / 2 - 0.13, 0.06), scale: [CALENDAR.width, 0.26, 0.05] }),
    part(GEO.box, lit(PAPER_COLOR), { at: onLeftWall(RULER.z, RULER.height / 2 + 0.2, 0.03), scale: [0.04, RULER.height, RULER.width] }),
    ...ruler,
  );
  stage.onFrame((pos) => { bulb.opacity = 0.35 + 0.64 * lampGlow(pos); });
}
