import { token } from "../../scene/palette";

/** Colours of the two dials. The lit arc uses the brand colours the app's rings use; the rest are scene-only neutrals. */
export interface DialPalette {
  /** Stops of the lit arc: the cycle ring runs through all three, the pregnancy ring through the first two. */
  halo: readonly [string, string, string];
  /** The one colour of everything AI does (same as on the other stories). */
  ai: string;
  lamp: string;
  ink: string;
}

export const readDialPalette = (): DialPalette => ({
  halo: [token("--halo-1", "#4f6bec"), token("--halo-2", "#7a5cf0"), token("--halo-3", "#d2559b")],
  ai: token("--halo-2", "#7a5cf0"),
  lamp: token("--lamp", "#ffc46b"),
  ink: token("--ink", "#12152b"),
});

export const PLATE_COLOR = "#f3f2fb";
export const WELL_COLOR = "#ffffff";
export const BEZEL_COLOR = "#c5c9ee";
/** A segment that is not lit yet (the app's ring track). */
export const TRACK_COLOR = "#dcdef0";
export const DOT_COLOR = "#aeb3df";
export const LABEL_COLOR = "#4a4f7a";
export const PAPER_COLOR = "#ffffff";
export const PRINT_COLOR = "#20243f";
export const PRINT_LIGHT_COLOR = "#aab3d8";
export const CUP_COLOR = "#fdf8f1";
export const TEA_COLOR = "#c98a4b";
export const FRUIT_COLOR = "#f7a9c4";
export const SLAB_COLOR = "#8f9ad8";
