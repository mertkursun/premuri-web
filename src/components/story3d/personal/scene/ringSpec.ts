import { joined } from "../../../hub/join";
import type { SceneSpec } from "../../scene/engine";
import { frameFor } from "../../scene/rig";
import { PERSONAL_BOUNDS, PERSONAL_MAX_ZOOM } from "../days";
import { PERSONAL_COUNT } from "../stops";
import { addCard } from "./card";
import { addCheckin } from "./checkin";
import { PERSONAL_CHIPS } from "./chips";
import { addRingLight } from "./light";
import { addProps } from "./props";
import { addRing } from "./ring";
import { addSos } from "./sos";

/** The personal health story: the thirty-day ring. No haze, no camera sway; the ring turns, the camera only reframes. */
export const RING_SPEC: SceneSpec = joined("personal", {
  builders: [addRingLight, addRing, addProps, addCheckin, addSos, addCard],
  chips: PERSONAL_CHIPS,
  stopCount: PERSONAL_COUNT,
  frameAt: (pos, size) => frameFor(PERSONAL_BOUNDS, pos, size, PERSONAL_MAX_ZOOM),
  hazeRange: null,
});
