import { token } from "../../scene/palette";

/** Colours of the nursery. Brand and area colours come from the site tokens; the rest are scene-only neutrals. */
export interface RoomPalette {
  /** The baby area's own colour. */
  area: string;
  /** The one colour of everything AI does (same as on the personal story). */
  ai: string;
  blue: string;
  okay: string;
  lamp: string;
  ink: string;
}

export const readRoomPalette = (): RoomPalette => ({
  area: token("--area-baby", "#d2559b"),
  ai: token("--halo-2", "#7a5cf0"),
  blue: token("--halo-1", "#4f6bec"),
  okay: token("--area-personal", "#2fb8a2"),
  lamp: token("--lamp", "#ffc46b"),
  ink: token("--ink", "#12152b"),
});

export const FLOOR_COLOR = "#ecdcc8";
export const RUG_COLOR = "#f7eef4";
export const WALL_COLOR = "#f6ecf2";
export const TRIM_COLOR = "#ffffff";
export const WOOD_COLOR = "#e2c7a4";
export const BEDDING_COLOR = "#fdf6ee";
export const CHAIR_COLOR = "#b9a6ee";
export const CHAIR_SHADE_COLOR = "#9f8be0";
export const PAPER_COLOR = "#ffffff";
export const CELL_COLOR = "#e4e0ee";
export const GUIDE_COLOR = "#cdbfe0";
export const SKIN_COLOR = "#f3d9c8";
export const BLANKET_COLOR = "#fff3d6";
export const TRUNK_COLOR = "#8a6f5c";
/** The three carers, in the app's person-light colours. */
export const CARER_COLORS: readonly string[] = ["#f1a7d6", "#7fa2ff", "#b7a8ff"];
/** Window pane per camera key: evening, night, deep night, dawn, noon, afternoon, the fever night, then the seasons and a night a year on. */
export const PANE_COLORS: readonly string[] = ["#f9d8c4", "#1d2452", "#141a40", "#ffe1b5", "#bfe0ff", "#cfe2fb", "#1a2150", "#d9e6f2", "#e3ebf5", "#cfe8f5", "#d4ebf6", "#dcefe9", "#1b2150"];
/** The tree outside per camera key: summer green through the first night and day, the fever night, autumn, winter, the first leaves at the check-up and the first bowl, blossom. */
export const FOLIAGE_COLORS: readonly string[] = ["#74c494", "#3d6b62", "#2f5550", "#7fcf9c", "#74c494", "#74c494", "#35605a", "#e89a4c", "#f4f7fd", "#a9dc9c", "#a9dc9c", "#8fd39a", "#f5a9cb"];
export const LIGHT_KEYS = {
  day: { sky: "#ffffff", ground: "#e6d6d2", fill: 2.3, sun: "#fff3e0", sunPower: 1.5 },
  night: { sky: "#515aa6", ground: "#15173a", fill: 0.85, sun: "#8f9cf0", sunPower: 0.25 },
} as const;
