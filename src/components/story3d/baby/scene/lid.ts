import { MeshLambertMaterial } from "three";
import { GEO, group, part, type Stage } from "../../scene/kit";
import { AREA_HOMES, ROOF_RISE } from "../../scene/layout";
import { emergeAmount } from "../../scene/worldState";
import { ramp } from "../../timeline";
import { ROOM, darkness } from "../room";

/**
 * What closes the cut-away room into the baby home as it stands on the map: the two walls on the viewer's side and the roof, in that
 * house's own colours and proportions. As the story comes out of the house the roof lifts away and the two walls sink, and the room
 * is open; going back they close again. Timed by the emergence, not by the story.
 */
const HOME = AREA_HOMES.baby;
const SIDE = ROOM.half * 2 + ROOM.wall;
/** The room is the house's inside, so the roof keeps the house's rise over its width. */
const ROOF = { rise: (ROOF_RISE / HOME.width) * SIDE, overhang: 1.2, lift: 7 } as const;
const OPENING = { walls: [0.12, 0.62], roof: [0.05, 0.5], fade: [0.2, 0.55] } as const;
const HIDDEN = 0.01;
const NIGHT_MAKEUP = 0.72;

export function addLid(stage: Stage): void {
  const wall = new MeshLambertMaterial({ color: HOME.wall, emissive: HOME.wall, flatShading: true });
  const tiles = new MeshLambertMaterial({ color: HOME.roofColor, emissive: HOME.roofColor, flatShading: true, transparent: true });
  const front = part(GEO.box, wall);
  const side = part(GEO.box, wall);
  const roof = part(GEO.pyramid, tiles, { scale: [SIDE + ROOF.overhang, ROOF.rise, SIDE + ROOF.overhang] });
  const lid = group([front, side, roof]);
  stage.root.add(lid);
  stage.onFrame((pos) => {
    const amount = emergeAmount();
    /* The house stands in the map's morning whatever the hour inside: at night its own colour makes up for the room's dim light. */
    wall.emissiveIntensity = tiles.emissiveIntensity = darkness(pos) * NIGHT_MAKEUP;
    lid.visible = amount < 0.999;
    if (!lid.visible) return;
    const standing = 1 - ramp(amount, OPENING.walls[0], OPENING.walls[1]);
    const height = Math.max(HIDDEN, ROOM.height * standing);
    front.visible = side.visible = standing > HIDDEN;
    front.scale.set(SIDE, height, ROOM.wall);
    front.position.set(-ROOM.wall / 2, height / 2 - ROOM.wall / 2, ROOM.half + ROOM.wall / 2);
    side.scale.set(ROOM.wall, height, SIDE);
    side.position.set(ROOM.half + ROOM.wall / 2, height / 2 - ROOM.wall / 2, -ROOM.wall / 2);
    const lifted = ramp(amount, OPENING.roof[0], OPENING.roof[1]);
    tiles.opacity = 1 - ramp(amount, OPENING.fade[0], OPENING.fade[1]);
    roof.visible = tiles.opacity > HIDDEN;
    roof.position.set(-ROOM.wall / 2, ROOM.height - ROOM.wall / 2 + ROOF.rise / 2 + lifted * ROOF.lift, -ROOM.wall / 2);
  });
}
