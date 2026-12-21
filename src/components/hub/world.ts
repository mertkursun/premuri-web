import type { AreaId } from "../../config/areas";
import { AREA_HOMES, ROOF_RISE, buildingById, type BuildingShape, type Vec3 } from "../story3d/scene/layout";
import { BABY_BOUNDS, BABY_MAX_ZOOM } from "../story3d/baby/room";
import { PERSONAL_BOUNDS, PERSONAL_MAX_ZOOM } from "../story3d/personal/days";
import { HAZE_LINE, frameAt as careFrameAt, frameFor, isDesktop, type Frame, type Size } from "../story3d/scene/rig";
import { boundsOf, toPlane, type Bounds } from "../story3d/scene/view";
import { pathViewAt } from "../story3d/path/stones";

/** The home page hub as pure maths (no three.js): which houses belong to which area and how the camera frames them. */

/** Order of the areas on the hub; "next" follows it, and so does the scroll: each story's end offers the one after it. */
export const HUB_ORDER: readonly AreaId[] = ["care", "personal", "cycle", "pregnancy", "baby"];
/** The area after one, in the hub's order; none after the last. The offer names the area only: after the cycle story it must not read as the way into pregnancy. */
export const nextArea = (area: AreaId): AreaId | null => HUB_ORDER[HUB_ORDER.indexOf(area) + 1] ?? null;

/** Houses of each area. Care is the three homes of its story; personal is "your" home in the city. */
export const HUB_HOUSES: Record<AreaId, readonly BuildingShape[]> = {
  care: [buildingById("gran"), buildingById("you"), buildingById("sibling")],
  personal: [buildingById("you")],
  cycle: [AREA_HOMES.cycle],
  pregnancy: [AREA_HOMES.pregnancy],
  baby: [AREA_HOMES.baby],
};
/** The house an area's label and hit target sit on (care: the mother's house, so it does not collide with "your" home). */
export const mainHouse = (area: AreaId): BuildingShape => HUB_HOUSES[area][0];
export const roofOf = (shape: BuildingShape): Vec3 => [shape.x, shape.base + shape.height + (shape.roof === "pyramid" ? ROOF_RISE : 0.2), shape.z];

const corners = (shape: BuildingShape, margin: number): Vec3[] => {
  const top = shape.base + shape.height + ROOF_RISE + margin * 0.6;
  return [
    [shape.x - shape.width / 2 - margin, shape.base, shape.z + shape.depth / 2 + margin],
    [shape.x + shape.width / 2 + margin, shape.base, shape.z + shape.depth / 2 + margin],
    [shape.x + shape.width / 2 + margin, shape.base, shape.z - shape.depth / 2 - margin],
    [shape.x - shape.width / 2 - margin, top, shape.z - shape.depth / 2],
    [shape.x + shape.width / 2 + margin, top, shape.z + shape.depth / 2],
  ];
};
/** Everything the hub shows: all the areas' houses with some land around them. */
const HUB_BOUNDS: Bounds = boundsOf(Object.values(HUB_HOUSES).flat().flatMap((shape) => corners(shape, 2.6)));
/** A close shot of one area's house: where a launch lands and where its story page opens. */
const SPOT_ROOM = 3;
const spotBounds = (area: AreaId): Bounds => boundsOf(corners(mainHouse(area), SPOT_ROOM));

/** A camera frame plus where the land dissolves into the sky (fraction of the height from the top). */
export interface HubView extends Frame { haze: number }
export type Spot = "hub" | AreaId;

interface Insets { left: number; right: number; top: number; bottom: number }
/**
 * Free part of the stage, as shares of its size. The stage is always the whole viewport. Hub: the list has the left on wide screens;
 * on narrow ones the page covers the lower half, so the map keeps to the upper one. Spot: a close shot in the same free part.
 */
const FREE = {
  hub: { wide: { left: 0.44, right: 0.02, top: 0.27, bottom: 0.04 }, narrow: { left: 0.01, right: 0.01, top: 0.1, bottom: 0.515 } },
  spot: { wide: { left: 0.42, right: 0.04, top: 0.16, bottom: 0.1 }, narrow: { left: 0.02, right: 0.02, top: 0.14, bottom: 0.56 } },
} as const;
const HUB_HAZE = { wide: 0.2, narrow: 0.06 } as const;
const MAX_ZOOM = { hub: 30, spot: 96 } as const;

function fitInto(bounds: Bounds, size: Size, share: Insets, maxZoom: number): Frame {
  const free = { left: size.width * share.left, right: size.width * share.right, top: size.height * share.top, bottom: size.height * share.bottom };
  const [freeWidth, freeHeight] = [size.width - free.left - free.right, size.height - free.top - free.bottom];
  const zoom = Math.min(maxZoom, freeWidth / (bounds.maxX - bounds.minX), freeHeight / (bounds.maxY - bounds.minY));
  const [offsetX, offsetY] = [free.left + freeWidth / 2 - size.width / 2, size.height / 2 - (free.top + freeHeight / 2)];
  return { cx: (bounds.minX + bounds.maxX) / 2 - offsetX / zoom, cy: (bounds.minY + bounds.maxY) / 2 - offsetY / zoom, zoom };
}

/**
 * Stories whose scene stands on the map in its house's place (ring, nursery): how many map units one of their units is, and their
 * own opening frame. The interior's origin is the ground under the house.
 */
export type JoinedArea = "personal" | "baby";
const JOINS: Record<JoinedArea, { scale: number; bounds: readonly Bounds[]; maxZoom: number }> = {
  personal: { scale: 1, bounds: PERSONAL_BOUNDS, maxZoom: PERSONAL_MAX_ZOOM },
  baby: { scale: 0.26, bounds: BABY_BOUNDS, maxZoom: BABY_MAX_ZOOM },
};
export const isJoined = (spot: Spot): spot is JoinedArea => spot === "personal" || spot === "baby";
const groundOf = (area: AreaId): readonly [number, number] => {
  const house = mainHouse(area);
  return toPlane([house.x, house.base, house.z]);
};
/** A map frame as the interior's own, and the reverse. */
export const toInterior = (area: JoinedArea, frame: Frame): Frame => {
  const [[x, y], { scale }] = [groundOf(area), JOINS[area]];
  return { cx: (frame.cx - x) / scale, cy: (frame.cy - y) / scale, zoom: frame.zoom * scale };
};
export const toMap = (area: JoinedArea, frame: Frame): Frame => {
  const [[x, y], { scale }] = [groundOf(area), JOINS[area]];
  return { cx: x + frame.cx * scale, cy: y + frame.cy * scale, zoom: frame.zoom / scale };
};
/** How much closer (or wider) than the story's opening frame the close shot of its house is, at most. */
const SPOT_LEAD = 2.2;
/**
 * The close shot of a joined story's house: the story's own opening frame, zoomed about the house so that the house already sits
 * where the story will have it. Coming out of the house is then one straight zoom, with no sideways shift.
 */
function joinedSpot(area: JoinedArea, size: Size): Frame {
  const { bounds, maxZoom } = JOINS[area];
  const opening = toMap(area, frameFor(bounds, 0, size, maxZoom));
  const [x, y] = groundOf(area);
  const zoom = Math.min(MAX_ZOOM.spot, opening.zoom * SPOT_LEAD);
  return { cx: x + (opening.cx - x) * (opening.zoom / zoom), cy: y + (opening.cy - y) * (opening.zoom / zoom), zoom };
}

/** The view of a spot on a stage of a given size. The care and pregnancy spots are those stories' own opening shots, so that cut is exact. */
export function viewOf(spot: Spot, size: Size): HubView {
  const layout = isDesktop(size) ? "wide" : "narrow";
  if (spot === "hub") return { ...fitInto(HUB_BOUNDS, size, FREE.hub[layout], MAX_ZOOM.hub), haze: HUB_HAZE[layout] };
  if (spot === "care") return { ...careFrameAt(0, size), haze: isDesktop(size) ? HAZE_LINE.desktop : HAZE_LINE.phone };
  if (spot === "pregnancy") return pathViewAt(0, size);
  if (isJoined(spot)) return { ...joinedSpot(spot, size), haze: HAZE_LINE.stops };
  return { ...fitInto(spotBounds(spot), size, FREE.spot[layout], MAX_ZOOM.spot), haze: HAZE_LINE.stops };
}

export const HAZE_DEPTH = HAZE_LINE.depth;
/** SVG viewBox that shows exactly what a frame shows. */
export const viewBoxOf = (frame: Frame, size: Size): string => {
  const [width, height] = [size.width / frame.zoom, size.height / frame.zoom];
  return [frame.cx - width / 2, -(frame.cy + height / 2), width, height].map((n) => n.toFixed(3)).join(" ");
};
