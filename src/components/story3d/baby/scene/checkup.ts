import type { MeshBasicMaterial } from "three";
import { GEO, glow, group, lit, part, type Stage } from "../../scene/kit";
import { eventProgress, ramp, stopPresence } from "../../timeline";
import { AT } from "../spots";
import { BABY_KEY, MOMENT } from "../stops";
import { GUIDE_COLOR, PAPER_COLOR, readRoomPalette, type RoomPalette } from "./colors";
import { HIDDEN, facing, show } from "../../scene/facing";
import { aiSheet } from "./moments";

/** The check-up: the visit is recorded (sound rings), then the AI signature writes the summary on a sheet. */
function addVisit(stage: Stage, palette: RoomPalette): void {
  const sheet = aiSheet(stage, AT.visit, palette, [1.2, 1.1, 0.9, 1.0]);
  const voice = facing([AT.visit[0] + 1.3, AT.visit[1] - 0.4, AT.visit[2] + 0.6]);
  const rings = [0, 1, 2].map(() => part(GEO.ring, glow(palette.ai, 0.9)));
  voice.add(...rings);
  stage.root.add(voice);
  stage.onFrame((pos, time) => {
    const presence = stopPresence(pos, BABY_KEY.visit);
    const event = eventProgress(pos, BABY_KEY.visit);
    show(sheet.node, presence * ramp(event, MOMENT.summary - 0.2, MOMENT.summary - 0.05));
    sheet.play(event, MOMENT.summary - 0.05, MOMENT.summary + 0.1);
    const recording = presence * (1 - ramp(event, MOMENT.summary - 0.1, MOMENT.summary));
    voice.visible = recording > HIDDEN;
    rings.forEach((ring, index) => {
      const beat = (time * 0.8 + index / rings.length) % 1;
      ring.scale.setScalar(0.25 + beat * 0.6);
      (ring.material as MeshBasicMaterial).opacity = recording * (1 - beat);
    });
  });
}

const SOLID_ROWS = 2;
/** The first bowl: a small bowl and spoon on the side table; the log card beside it gains the solid food row, then a care note. */
function addSolids(stage: Stage, palette: RoomPalette): void {
  const bowl = group([
    part(GEO.post, lit(PAPER_COLOR), { at: [-0.28, 0.1, 0.25], scale: [0.42, 0.2, 0.42] }),
    part(GEO.post, lit(palette.lamp), { at: [-0.28, 0.21, 0.25], scale: [0.34, 0.03, 0.34] }),
    part(GEO.box, lit(palette.area), { at: [-0.02, 0.24, 0.32], scale: [0.36, 0.04, 0.06], turn: [0, 0, 0.5] }),
  ], AT.bowl);
  const card = facing(AT.solids);
  const rows = Array.from({ length: SOLID_ROWS }, (_, index) =>
    part(GEO.box, glow(index === 0 ? palette.area : GUIDE_COLOR), { at: [0.08, 0.2 - index * 0.36, 0.03], scale: [0.7, 0.16, 0.01] }));
  card.add(part(GEO.box, glow(PAPER_COLOR), { scale: [1.15, 1.0, 0.04] }), ...rows);
  stage.root.add(bowl, card);
  stage.onFrame((pos) => {
    const presence = stopPresence(pos, BABY_KEY.solids);
    const event = eventProgress(pos, BABY_KEY.solids);
    show(bowl, presence);
    show(card, presence * ramp(event, 0.12, 0.28));
    rows.forEach((row, index) => { row.visible = event > 0.3 + index * 0.2; });
  });
}

/** The check-up and the first bowl after it. */
export function addCheckup(stage: Stage): void {
  const palette = readRoomPalette();
  [addVisit, addSolids].forEach((add) => add(stage, palette));
}
