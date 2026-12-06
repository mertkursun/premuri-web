import type { Group } from "three";
import { KEY } from "../stops";
import { cameraKey, ramp } from "../timeline";
import { pop } from "./icons";
import { GEO, group, lit, part, type Stage } from "./kit";
import { doorstep, type Vec3 } from "./layout";
import { dusk } from "./lights";
import { PEOPLE_COLORS } from "./palette";

const BODY_Y = 0.32;
const HEAD_Y = 0.74;
const HEAD_SIZE = 0.13;
const SKIN_COLOR = "#f3d3c2";
/** People are drawn a little large, like the landmark buildings. */
const PERSON_SIZE = 1.5;

/** A tiny capsule person. */
export const person = (color: string): Group =>
  group([part(GEO.body, lit(color), { at: [0, BODY_Y, 0] }), part(GEO.orb, lit(SKIN_COLOR), { at: [0, HEAD_Y, 0], scale: HEAD_SIZE })]);

const offset = ([x, y, z]: Vec3, dx: number, dz = 0): Vec3 => [x + dx, y, z + dz];

/** 0..1 while the mother is in the city for her appointment and the pharmacy (camera keys of those two stops). */
const inCity = (pos: number): number => ramp(cameraKey(pos), KEY.visit - 0.6, KEY.visit - 0.3) * (1 - ramp(cameraKey(pos), KEY.duty - 0.7, KEY.duty - 0.4));
const at = (stop: number) => (pos: number): number => ramp(cameraKey(pos), stop - 0.5, stop - 0.2) * (1 - ramp(cameraKey(pos), stop + 0.3, stop + 0.6));

/** The family, where the story needs them: the mother at her door (or in the city with you), the sibling at theirs in the evening. */
export function addPeople(stage: Stage): void {
  const stand = (where: Vec3, color: string, amount: (pos: number) => number) => pop(stage, { at: where, amount: (pos) => amount(pos) * PERSON_SIZE }, person(color));
  stand(offset(doorstep("gran"), 0.9), PEOPLE_COLORS[0], (pos) => (1 - dusk(pos)) * (1 - inCity(pos)));
  stand(offset(doorstep("hospital", 0.8), -0.5), PEOPLE_COLORS[0], at(KEY.visit));
  stand(offset(doorstep("hospital", 0.8), 0.4, 0.2), PEOPLE_COLORS[1], at(KEY.visit));
  stand(offset(doorstep("pharmacy", 0.8), -0.4), PEOPLE_COLORS[0], at(KEY.pharmacy));
  stand(offset(doorstep("pharmacy", 0.8), 0.5, 0.2), PEOPLE_COLORS[1], at(KEY.pharmacy));
  stand(offset(doorstep("pharmacy", 0.8), 1.6, -0.3), PEOPLE_COLORS[4], at(KEY.pharmacy));
  stand(offset(doorstep("sibling"), 0.9), PEOPLE_COLORS[2], (pos) => ramp(cameraKey(pos), KEY.duty - 0.5, KEY.duty - 0.2) * (1 - ramp(cameraKey(pos), KEY.night - 0.5, KEY.night - 0.2)));
}
