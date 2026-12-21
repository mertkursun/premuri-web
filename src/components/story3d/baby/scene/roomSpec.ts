import { joined } from "../../../hub/join";
import type { SceneSpec } from "../../scene/engine";
import { frameFor } from "../../scene/rig";
import { BABY_BOUNDS, BABY_MAX_ZOOM } from "../room";
import { BABY_COUNT } from "../stops";
import { BABY_CHIPS } from "./chips";
import { addFurniture } from "./furniture";
import { addGrowth } from "./growth";
import { addLid } from "./lid";
import { addMobile } from "./mobile";
import { addCheckup } from "./checkup";
import { addMoments } from "./moments";
import { addPeople } from "./people";
import { addShell } from "./shell";

/** The baby care story: one nursery, a night and then a year. No haze, no camera travel; the light and the mobile carry the time. */
export const ROOM_SPEC: SceneSpec = joined("baby", {
  builders: [addShell, addFurniture, addMobile, addPeople, addMoments, addCheckup, addGrowth, addLid],
  chips: BABY_CHIPS,
  stopCount: BABY_COUNT,
  frameAt: (pos, size) => frameFor(BABY_BOUNDS, pos, size, BABY_MAX_ZOOM),
  hazeRange: null,
});
