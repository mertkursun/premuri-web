/** Scene colours. Thread, lamp and ink colours are read from the site tokens so the 3D scene follows the brand. */

export function token(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const value = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value === "" ? fallback : value;
}

export interface ScenePalette {
  /** The one care thread. */
  thread: string;
  lamp: string;
  ink: string;
}

export const readPalette = (): ScenePalette => ({
  thread: token("--halo-1", "#4f6bec"),
  lamp: token("--lamp", "#ffc46b"),
  ink: token("--ink", "#12152b"),
});

export const LAND_COLOR = "#e3e8fb";
export const MEADOW_COLOR = "#d2ebde";
export const SAND_COLOR = "#f4ecdc";
export const SLOPE_COLOR = "#c6c8ee";
export const PEAK_COLOR = "#f6f7ff";
export const SEA_COLOR = "#8db2f7";
export const RIVER_COLOR = "#9dbdf9";
export const ROAD_COLOR = "#fbfbff";
/** A stepping stone of the pregnancy path before its week has come. */
export const STONE_COLOR = "#a9add6";
export const RAIL_COLOR = "#8f93bd";
export const TRAIN_COLOR = "#7a5cf0";
export const BOAT_COLOR = "#ffffff";
export const TREE_CROWN_COLOR = "#67b79d";
export const TREE_TRUNK_COLOR = "#8c7a8f";
export const DOOR_COLOR = "#4a4f7a";
export const WINDOW_DAY_COLOR = "#8fa2dc";
export const WINDOW_LIT_COLOR = "#ffd68a";
export const PULSE_CORE_COLOR = "#ffffff";
export const PAPER_COLOR = "#ffffff";
export const RECORDING_COLOR = "#e5484d";
export const PHARMACY_SIGN_COLOR = "#2fa57c";
export const PEOPLE_COLORS: readonly string[] = ["#5f78ee", "#d96aa8", "#8a70f2", "#f0a35a", "#3f9f86"];
