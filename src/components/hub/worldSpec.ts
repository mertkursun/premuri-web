import { CARE_SPEC } from "../story3d/scene/careSpec";
import type { SceneSpec } from "../story3d/scene/engine";
import { frameAt, hazeDepth, hazeLine, planeYAt, withDrift } from "../story3d/scene/rig";
import { CAMERA_DISTANCE, PITCH } from "../story3d/scene/view";
import { world } from "../story3d/scene/worldState";
import { HUB_CHIPS, addHubMarks } from "./hubMarks";
import { mixView, shareOf } from "./flight";
import { mapView } from "./join";
import { walk } from "../story3d/path/walk";
import { addStonePath } from "../story3d/path/scene/stonePath";
import { PATH_CHIPS } from "../story3d/path/chips";
import { PATH_COUNT } from "../story3d/path/stones";
import { lerp, toPos } from "../story3d/timeline";
import { flow, pathProgress, pathShare, storyShare } from "./worldFlow";
import { HAZE_DEPTH, viewOf, type HubView } from "./world";

const DEPTH_PER_PLANE_Y = 1 / Math.tan(PITCH);
let view: HubView | null = null;
/** The path's position follows the scroll at the engine's own rate; off the story it simply is where the scroll is. */
const FOLLOW_RATE = 9;
let last = 0;
function followPath(now: number, time: number): void {
  const target = toPos(pathProgress.get(), PATH_COUNT);
  walk.share = pathShare(now);
  walk.isHoming = flow.exit > 0;
  walk.pos = walk.share <= 0 || last === 0 ? target : walk.pos + (target - walk.pos) * Math.min(1, Math.min(0.1, time - last) * FOLLOW_RATE);
  last = time;
}

/**
 * The one map of the home page and the care story: the care story's scene, with a share (0..1) that says how much of the story is on
 * it. At 0 it is the bare hub (hub camera, morning, no people, threads, phones or labels); at 1 the care story as written. In between
 * the camera, the light and the story's objects blend, so going from the hub into the story and back never changes the map itself.
 */
export const WORLD_SPEC: SceneSpec = {
  ...CARE_SPEC,
  builders: [...CARE_SPEC.builders, addHubMarks, addStonePath],
  chips: [...CARE_SPEC.chips, ...HUB_CHIPS, ...PATH_CHIPS],
  presence: () => world.story,
  frameAt: (pos, size, time) => {
    const now = time * 1000;
    const share = storyShare(now);
    world.story = share;
    followPath(now, time);
    /* Off the care story the camera is the hub's own (it also flies to the other areas' houses). */
    if (shareOf("care", now) <= 0) {
      return (view = mapView(size, now));
    }
    /* On it, the camera is between the hub's frame and the story's: the flight in or out, and the pull-out at the end. */
    const care: HubView = { ...withDrift(frameAt(pos, size), pos, time), haze: hazeLine(pos, size) };
    return (view = share >= 1 ? care : mixView(viewOf("hub", size), care, share));
  },
  hazeRange: (pos, frame, size) => {
    const line = view?.haze ?? 0;
    const depth = lerp(HAZE_DEPTH, hazeDepth(pos), world.story);
    return [CAMERA_DISTANCE + planeYAt(line + depth, frame, size) * DEPTH_PER_PLANE_Y, CAMERA_DISTANCE + planeYAt(line, frame, size) * DEPTH_PER_PLANE_Y];
  },
};
