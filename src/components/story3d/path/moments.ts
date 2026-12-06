/** Scroll moments of the pregnancy story that its scene, its labels and its phone screens share (no three.js). */

/** Camera key (1-based; 0 is the opening) of each stop. */
export const PATH_KEY = { food: 1, scan: 2, counters: 3, closing: 4 } as const;
export type PathStopId = keyof typeof PATH_KEY;
export const PATH_STOP_IDS: readonly PathStopId[] = ["food", "scan", "counters", "closing"];
export const CONTRACTIONS_KEY = PATH_KEY.counters;
/** Shares of a stop's hold (0..1): the note is written, the printout is read, the contractions have become regular. */
export const NOTE_AT = 0.55;
export const READ_AT = 0.55;
export const REGULAR_AT = 0.6;
/** The stops where the app uses AI. */
export const AI_STOPS: readonly PathStopId[] = ["food", "scan"];
