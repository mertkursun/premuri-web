import type { SceneSpec } from "../../scene/engine";
import { dialFrameAt } from "../framing";
import { DIAL_COUNT } from "../stops";
import { DIAL_CHIPS } from "../chips";
import { addCycleMoments } from "./cycleMoments";
import { addDials } from "./dials";

/** The cycle story: its dial, facing the viewer. No haze, no sky. */
export const DIAL_SPEC: SceneSpec = {
  builders: [addDials, addCycleMoments],
  chips: DIAL_CHIPS,
  stopCount: DIAL_COUNT,
  frameAt: (pos, size) => dialFrameAt(pos, size),
  hazeRange: null,
  /* Its labels are scaled with the dial by the page (stories.css): they are simply there. */
  presence: () => 1,
};
