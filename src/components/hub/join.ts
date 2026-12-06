import type { AreaId } from "../../config/areas";
import type { SceneSpec } from "../story3d/scene/engine";
import type { Frame, Size } from "../story3d/scene/rig";
import { toPlane } from "../story3d/scene/view";
import { emergeAmount, emergence } from "../story3d/scene/worldState";
import { ramp } from "../story3d/timeline";
import { walk } from "../story3d/path/walk";
import { pathViewAt } from "../story3d/path/stones";
import { destination, mixView, pullOut, viewAt } from "./flight";
import { mainHouse, toInterior, toMap, viewOf, type HubView, type JoinedArea } from "./world";
import { flow } from "./worldFlow";

/**
 * How an interior scene is joined to its house on the live map (pure maths). The interior has its own units and its own canvas, laid
 * exactly over the map's; both cameras look down the same diagonal. `scale` is how many map units one interior unit is, with the
 * interior's origin on the ground under the house: so a map frame has one exact twin in the interior and the reverse, and while a
 * story comes out of its house the two cameras move as one.
 */
/** Labels of the interior come last, once it stands. */
const LABELS_FROM = 0.72;

/** How much of an interior's labels shows while it comes out of its house. */
export const labelPresence = (): number => ramp(emergeAmount(), LABELS_FROM, 1);

/** The map frame the open interior is heading for (its own frame, in map terms); null while none is open. */
export const join: { target: Frame | null } = { target: null };

/** Between two frames: position linear, zoom geometric (the same rule on both canvases keeps them in register). */
export const mixFrame = (from: Frame, to: Frame, t: number): Frame => ({
  cx: from.cx + (to.cx - from.cx) * t, cy: from.cy + (to.cy - from.cy) * t, zoom: Math.exp(Math.log(from.zoom) + (Math.log(to.zoom) - Math.log(from.zoom)) * t),
});
/** The map's close shot of an area's house, pushed in further about a point of the house (for a story that only grows out of it). */
export const pushedIn = (area: AreaId, size: Size, by: number): Frame => {
  const spot = viewOf(area, size);
  const house = mainHouse(area);
  const [x, y] = toPlane([house.x, house.base + house.height / 2, house.z]);
  return { cx: x + (spot.cx - x) / by, cy: y + (spot.cy - y) / by, zoom: spot.zoom * by };
};

/** An interior scene's spec, joined to its house: at emergence 0 its camera is the map's close shot of the house, at 1 its own. */
export function joined(area: JoinedArea, spec: SceneSpec): SceneSpec {
  return {
    ...spec,
    presence: labelPresence,
    frameAt: (pos, size, time) => {
      const own = spec.frameAt(pos, size, time);
      const amount = emergeAmount();
      join.target = toMap(area, own);
      /* From wherever the map's camera is now (it may still be flying in), so the two canvases stay in register all the way. */
      return amount >= 1 ? own : mixFrame(toInterior(area, viewAt(size, time * 1000)), own, amount);
    },
  };
}

/**
 * The map's camera while the care story is not on it: the hub's own flights, the pregnancy story's walk along its stones, an interior story coming out of its house (in register
 * with its canvas) and the scroll-driven pull-out at such a story's end. The scene and the HTML sky both ask here.
 */
export function mapView(size: Size, now: number): HubView {
  /* The pregnancy story is on the map itself: between the hub's frame and the path's, by how much of the story is on. */
  if (walk.share > 0) return mixView(viewOf("hub", size), pathViewAt(walk.pos, size), walk.share);
  const from = destination();
  if (flow.exit > 0 && from !== "hub") return pullOut(from, size, flow.exit);
  const rest = viewAt(size, now);
  const amount = emergence.area === from && join.target ? emergence.amount : 0;
  return amount > 0 ? { ...mixFrame(rest, join.target ?? rest, amount), haze: rest.haze } : rest;
}
