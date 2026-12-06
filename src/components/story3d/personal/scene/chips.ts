import type { ChipSpec } from "../../scene/chipSpecs";
import type { Vec3 } from "../../scene/layout";
import { eventProgress, ramp, stopPresence } from "../../timeline";
import { CONTACTS, FRONT_POINT, onRing, ringTurn, tileAngle, toWorld } from "../days";
import { PERSONAL_KEY, PERSONAL_STOPS } from "../stops";

const ABOVE_TILE = 2.3;
const DAY_ANCHOR: Vec3 = [FRONT_POINT[0], FRONT_POINT[1] + ABOVE_TILE, FRONT_POINT[2]];
const SOS_DAY = PERSONAL_STOPS[PERSONAL_KEY.sos - 1].day;

/** One day label per stop above the raised tile (the AI stops carry the AI dot), plus the emergency contacts' label. Ids map to `chips.*`. */
export const PERSONAL_CHIPS: readonly ChipSpec[] = [
  ...PERSONAL_STOPS.slice(0, -1).map((stop, index): ChipSpec => ({
    id: stop.id,
    anchor: () => DAY_ANCHOR,
    amount: (pos) => stopPresence(pos, index + 1),
    tone: stop.isAi ? "ai" : stop.id === "sos" ? "alert" : "lamp",
  })),
  {
    id: "contacts",
    anchor: (pos) => {
      const [x, , z] = toWorld(onRing(tileAngle(SOS_DAY) + CONTACTS.spread, CONTACTS.radius), ringTurn(pos));
      return [x, 2.3, z];
    },
    amount: (pos) => stopPresence(pos, PERSONAL_KEY.sos) * ramp(eventProgress(pos, PERSONAL_KEY.sos), 0.12, 0.3),
    tone: "alert",
  },
];
