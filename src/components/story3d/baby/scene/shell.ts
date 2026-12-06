import { Color, DirectionalLight, HemisphereLight, PointLight } from "three";
import { GEO, glow, group, lit, part, type Stage } from "../../scene/kit";
import { lerp } from "../../timeline";
import { ROOM, TABLE, WINDOW, darkness, lampGlow, onRightWall, sunbeam } from "../room";
import { babyKey } from "../stops";
import { FLOOR_COLOR, FOLIAGE_COLORS, LIGHT_KEYS, PANE_COLORS, RUG_COLOR, TRIM_COLOR, TRUNK_COLOR, WALL_COLOR, readRoomPalette } from "./colors";

const FLAT: readonly [number, number, number] = [-Math.PI / 2, 0, 0];
const SIDE = ROOM.half * 2;
const LAMP_POWER = 15;

/** Colour of a per-key list at a story position. */
function colorAt(colors: readonly Color[], pos: number, into: Color): void {
  const key = babyKey(pos);
  const index = Math.min(colors.length - 2, Math.floor(key));
  into.lerpColors(colors[index], colors[index + 1], key - index);
}

/** Floor, the two back walls, the window with the tree outside, and the room's three lights (sky fill, sun, night lamp). */
export function addShell(stage: Stage): void {
  const palette = readRoomPalette();
  const wall = lit(WALL_COLOR);
  const [paneColors, foliageColors] = [PANE_COLORS, FOLIAGE_COLORS].map((list) => list.map((value) => new Color(value)));
  const pane = glow(PANE_COLORS[0]);
  const foliage = glow(FOLIAGE_COLORS[0]);
  const beam = glow(palette.lamp, 0.3);
  const [cx, cy] = [WINDOW.x, WINDOW.bottom + WINDOW.height / 2];
  const frame = (x: number, y: number, width: number, height: number) => part(GEO.box, lit(TRIM_COLOR), { at: onRightWall(x, y, 0.07), scale: [width, height, 0.14] });
  stage.root.add(group([
    part(GEO.box, lit(FLOOR_COLOR), { at: [0, -ROOM.wall / 2, 0], scale: [SIDE, ROOM.wall, SIDE] }),
    part(GEO.disc, lit(RUG_COLOR), { at: [-0.4, 0.02, -0.2], turn: [...FLAT], scale: 2.7 }),
    part(GEO.box, wall, { at: [-ROOM.half - ROOM.wall / 2, ROOM.height / 2 - ROOM.wall / 2, 0], scale: [ROOM.wall, ROOM.height + ROOM.wall, SIDE] }),
    part(GEO.box, wall, { at: [-ROOM.wall / 2, ROOM.height / 2 - ROOM.wall / 2, -ROOM.half - ROOM.wall / 2], scale: [SIDE + ROOM.wall, ROOM.height + ROOM.wall, ROOM.wall] }),
    part(GEO.box, pane, { at: onRightWall(cx, cy, 0.03), scale: [WINDOW.width, WINDOW.height, 0.04] }),
    part(GEO.box, glow(TRUNK_COLOR), { at: onRightWall(cx + 0.55, WINDOW.bottom + 0.55, 0.06), scale: [0.16, 1.1, 0.02] }),
    ...[[0.55, 1.45, 0.62], [0.05, 1.2, 0.42], [1.0, 1.15, 0.4]].map(([dx, dy, size]) => part(GEO.disc, foliage, { at: onRightWall(cx + dx, WINDOW.bottom + dy, 0.08), scale: size })),
    frame(cx, WINDOW.bottom - 0.08, WINDOW.width + 0.32, 0.16), frame(cx, WINDOW.bottom + WINDOW.height + 0.08, WINDOW.width + 0.32, 0.16),
    frame(cx - WINDOW.width / 2 - 0.08, cy, 0.16, WINDOW.height), frame(cx + WINDOW.width / 2 + 0.08, cy, 0.16, WINDOW.height), frame(cx, cy, 0.1, WINDOW.height),
    part(GEO.box, beam, { at: [cx - 0.5, 0.03, -1.6], scale: [WINDOW.width, 0.02, 4.4] }),
  ]));

  const fill = new HemisphereLight("#ffffff", "#e6d6d2", 2);
  const sun = new DirectionalLight("#ffffff", 1.5);
  sun.position.set(8, 14, 12);
  const lamp = new PointLight(palette.lamp, 0, 16, 1.6);
  lamp.position.set(TABLE.at[0], TABLE.height + 1.1, TABLE.at[2] + 0.2);
  stage.root.add(fill, sun, lamp);
  const { day, night } = LIGHT_KEYS;
  const tones = { sky: [new Color(day.sky), new Color(night.sky)], ground: [new Color(day.ground), new Color(night.ground)], sun: [new Color(day.sun), new Color(night.sun)] };
  stage.onFrame((pos) => {
    const dark = darkness(pos);
    fill.color.lerpColors(tones.sky[0], tones.sky[1], dark);
    fill.groundColor.lerpColors(tones.ground[0], tones.ground[1], dark);
    fill.intensity = lerp(day.fill, night.fill, dark);
    sun.color.lerpColors(tones.sun[0], tones.sun[1], dark);
    sun.intensity = lerp(day.sunPower, night.sunPower, dark);
    lamp.intensity = lampGlow(pos) * LAMP_POWER;
    colorAt(paneColors, pos, pane.color);
    colorAt(foliageColors, pos, foliage.color);
    beam.opacity = 0.2 * sunbeam(pos);
    beam.visible = beam.opacity > 0.01;
  });
}

