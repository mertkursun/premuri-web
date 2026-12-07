import { PLATEAU_HEIGHT, TOWNS, fromMap, type MapPoint } from "./terrain";

/** Buildings and anchors of the region, shared by the WebGL scene and the static SVG map. y is up. */

export type BuildingId = "gran" | "you" | "sibling" | "pharmacy" | "hospital";
export type RoofKind = "pyramid" | "flat";
export type Vec3 = readonly [number, number, number];

export interface BuildingShape {
  x: number;
  z: number;
  /** Height of the ground the building stands on. */
  base: number;
  width: number;
  depth: number;
  height: number;
  roof: RoofKind;
  wall: string;
  roofColor: string;
}

export interface BuildingSpec extends BuildingShape {
  id: BuildingId;
}

export const ROOF_RISE = 1.2;

type Look = Pick<BuildingShape, "width" | "depth" | "height" | "roof" | "wall" | "roofColor">;

/** Places a building at an offset (in map units) from a town centre. */
const place = (town: MapPoint, du: number, dv: number, base: number, look: Look): BuildingShape => {
  const [x, z] = fromMap(town[0] + du, town[1] + dv);
  return { x, z, base, ...look };
};

const house = (roofColor: string, wall = "#fbf8ff", size = 1): Look => ({ width: 1.7 * size, depth: 1.6 * size, height: 1.1 * size, roof: "pyramid", wall, roofColor });
const tower = (height: number, wall = "#b4c0f4", roofColor = "#8a9bea"): Look => ({ width: 2.2, depth: 2.2, height, roof: "flat", wall, roofColor });

/** The five places of the story are drawn larger than their neighbours, like landmarks on an illustrated map. */
export const BUILDINGS: readonly BuildingSpec[] = [
  { id: "gran", ...place(TOWNS.coast, 0, 0, 0, { width: 3.2, depth: 3, height: 2, roof: "pyramid", wall: "#fbf8ff", roofColor: "#5f78ee" }) },
  { id: "you", ...place(TOWNS.city, -4.5, 3.2, 0, { width: 3.2, depth: 3, height: 2.4, roof: "pyramid", wall: "#fff6fa", roofColor: "#7a5cf0" }) },
  { id: "sibling", ...place(TOWNS.hill, 0, 0, PLATEAU_HEIGHT, { width: 3, depth: 2.8, height: 2, roof: "pyramid", wall: "#f7f3ff", roofColor: "#8a70f2" }) },
  { id: "pharmacy", ...place(TOWNS.city, 4.6, 7.6, 0, { width: 3.2, depth: 2.6, height: 1.8, roof: "flat", wall: "#f4fbf7", roofColor: "#63c7a2" }) },
  { id: "hospital", ...place(TOWNS.city, 1.2, -4.2, 0, { width: 5, depth: 3.6, height: 3.8, roof: "flat", wall: "#ffffff", roofColor: "#c9d4fb" }) },
];

const ROOFS = ["#7f92ea", "#9a86f0", "#6fb9a4", "#e08fb6", "#f0b070"] as const;
const row = (town: MapPoint, base: number, spots: readonly (readonly [number, number, number])[]): BuildingShape[] =>
  spots.map(([du, dv, size], index) => place(town, du, dv, base, house(ROOFS[index % ROOFS.length], "#fbf9ff", size)));

export type AreaHomeId = "cycle" | "pregnancy" | "baby";
/**
 * Homes of the areas that have no place in the care story: an apartment block in the city (cycle), another household's house in the
 * coastal town (pregnancy) and a family house in the hill town (baby). On the care story they are simply neighbours.
 */
export const AREA_HOMES: Record<AreaHomeId, BuildingShape> = {
  cycle: place(TOWNS.city, 5.6, -3, 0, tower(6.4, "#e6dcf8", "#c9a5ee")),
  pregnancy: place(TOWNS.coast, 5.4, -3.6, 0, { width: 2.7, depth: 2.5, height: 1.8, roof: "pyramid", wall: "#fff4f8", roofColor: "#b48cf2" }),
  baby: place(TOWNS.hill, 5, 2.2, PLATEAU_HEIGHT, { width: 2.7, depth: 2.5, height: 1.8, roof: "pyramid", wall: "#fffaf0", roofColor: "#e08fb6" }),
};

/** Anonymous neighbours: a fishing town, a city with a few towers, a village on the plateau. */
export const FILLERS: readonly BuildingShape[] = [
  ...row(TOWNS.coast, 0, [[-5, -1.5, 1], [-3.2, 1.6, 0.9], [5.4, 1.2, 0.9], [-6.6, 1, 0.8], [1.6, -5, 1], [-2.6, -4.6, 0.9], [7.4, -1.6, 0.8]]),
  ...row(TOWNS.hill, PLATEAU_HEIGHT, [[-4.4, 1, 0.9], [4.6, -2.6, 0.9], [-3.4, -3.4, 1], [0.6, -5, 0.8], [-6, -1.6, 0.8]]),
  ...Object.values(AREA_HOMES),
  ...row(TOWNS.city, 0, [[-7.4, -1.6, 1], [-1.4, 6.6, 0.9], [8.2, 1.4, 1], [-8, 5, 0.9], [1.6, 7.6, 0.8]]),
  place(TOWNS.city, 8, -5.6, 0, tower(4.6, "#c3ccf3", "#9aa8ea")),
  place(TOWNS.city, -3.4, -6.4, 0, tower(5.2, "#c3ccf3", "#9aa8ea")),
  place(TOWNS.city, 3.6, -8.4, 0, tower(7.4)),
  place(TOWNS.city, -6, -4.6, 0, tower(3.4, "#d0d7f6", "#a9b5ee")),
];

/** The house next door to the mother's: her neighbour, an emergency contact. */
export const NEIGHBOUR: BuildingShape = FILLERS[2];
/** Top of the neighbour's roof (their light), and a spot beside the house, clear of the mother's own labels (their label). */
export const NEIGHBOUR_TOP: Vec3 = [NEIGHBOUR.x, NEIGHBOUR.base + NEIGHBOUR.height + ROOF_RISE, NEIGHBOUR.z];
export const NEIGHBOUR_SIDE: Vec3 = [NEIGHBOUR.x + 3.6, NEIGHBOUR.base + 0.4, NEIGHBOUR.z - 1.4];

export const buildingById = (id: BuildingId): BuildingSpec => {
  const spec = BUILDINGS.find((b) => b.id === id);
  if (!spec) throw new Error(`Unknown building: ${id}`);
  return spec;
};

/** Highest point of a building: where its thread leaves. */
export const roofTop = (id: BuildingId): Vec3 => {
  const b = buildingById(id);
  return [b.x, b.base + b.height + (b.roof === "pyramid" ? ROOF_RISE : 0.15), b.z];
};

/** Middle of the front (+z) face at ground level: where doors and people stand. */
export const doorstep = (id: BuildingId, out = 0.5): Vec3 => {
  const b = buildingById(id);
  return [b.x, b.base, b.z + b.depth / 2 + out];
};

const HUB_RISE = 5.2;
const above = (id: BuildingId): Vec3 => {
  const [x, y, z] = roofTop(id);
  return [x, y + HUB_RISE, z];
};

/** The two phones the care reaches: yours over your home in the city, your sibling's over their house in the hills. */
export const HUB_YOU: Vec3 = above("you");
export const HUB_SIBLING: Vec3 = above("sibling");

/** The land is far larger than anything the camera frames, so no edge of the world is ever on screen. */
export const WORLD_SIZE = 320;
