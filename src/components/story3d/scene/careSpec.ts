import { addBuildings } from "./buildings";
import { CHIPS } from "./chipSpecs";
import { addDaylight } from "./daylight";
import type { SceneSpec } from "./engine";
import { addEvening } from "./evening";
import { addHub } from "./hub";
import { addLand } from "./land";
import { addLateDose } from "./lateDose";
import { addDayMarks } from "./marks";
import { addPeople } from "./people";
import { frameAt, hazeDepth, hazeLine, planeYAt, withDrift } from "./rig";
import { addThreads } from "./threadMesh";
import { addTraffic } from "./traffic";
import { STOP_COUNT } from "../timeline";
import { CAMERA_DISTANCE, PITCH } from "./view";

/** View depth gained per unit of image-plane height, for a point on the ground. */
const DEPTH_PER_PLANE_Y = 1 / Math.tan(PITCH);

/** The patient care story: the region map, its threads and the travelling camera. */
export const CARE_SPEC: SceneSpec = {
  builders: [addDaylight, addLand, addTraffic, addBuildings, addPeople, addThreads, addHub, addDayMarks, addEvening, addLateDose],
  chips: CHIPS,
  stopCount: STOP_COUNT,
  frameAt: (pos, size, time) => withDrift(frameAt(pos, size), pos, time),
  /* Ground at the haze line is fully dissolved; it starts to fade a little below it. */
  hazeRange: (pos, frame, size) => {
    const line = hazeLine(pos, size);
    return [
      CAMERA_DISTANCE + planeYAt(line + hazeDepth(pos), frame, size) * DEPTH_PER_PLANE_Y,
      CAMERA_DISTANCE + planeYAt(line, frame, size) * DEPTH_PER_PLANE_Y,
    ];
  },
};
