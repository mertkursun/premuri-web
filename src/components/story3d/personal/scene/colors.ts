import { token } from "../../scene/palette";

/** Colours of the ring scene. Brand, alert and "okay" colours come from the site tokens; the rest are scene-only neutrals. */
export interface RingPalette {
  /** Lit tiles run through the three brand arcs around the ring. */
  arcs: readonly [string, string, string];
  /** The one colour of everything AI does: scan light and the text it writes. */
  ai: string;
  alert: string;
  okay: string;
  lamp: string;
  ink: string;
}

export const readRingPalette = (): RingPalette => ({
  arcs: [token("--halo-1", "#4f6bec"), token("--halo-2", "#7a5cf0"), token("--halo-3", "#d2559b")],
  ai: token("--halo-2", "#7a5cf0"),
  alert: token("--alert", "#ff4d63"),
  okay: token("--area-personal", "#2fb8a2"),
  lamp: token("--lamp", "#ffc46b"),
  ink: token("--ink", "#12152b"),
});

export const GROUND_COLOR = "#dfe4f8";
export const PLAZA_COLOR = "#eef1ff";
export const TILE_UNLIT_COLOR = "#c9cdea";
export const PAPER_COLOR = "#ffffff";
export const HOUSE_COLOR = "#f6f7ff";
export const DOOR_COLOR = "#4a4f7a";
export const BOX_COLOR = "#ffffff";
export const WINDOW_DAY_COLOR = "#8fa2dc";
export const PERSON_COLORS: readonly string[] = ["#5f78ee", "#d96aa8"];
export const PERSON_SKIN_COLOR = "#f3d9c8";
