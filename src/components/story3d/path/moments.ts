/** Scroll moments of the pregnancy story that its scene, its labels and its phone screens share (no three.js). */

/** The stops in order: weeks 8, 12, 20, 30, 34, 38 and 40, then what comes after the birth. */
export const PATH_STOP_IDS = ["week", "food", "scan", "call", "bag", "counters", "labor", "closing"] as const;
export type PathStopId = (typeof PATH_STOP_IDS)[number];
/** Camera key (1-based; 0 is the opening) of each stop. */
export const PATH_KEY = Object.fromEntries(PATH_STOP_IDS.map((id, index) => [id, index + 1])) as Record<PathStopId, number>;
export const CONTRACTIONS_KEY = PATH_KEY.counters;
/** Shares of a stop's hold (0..1): the note is written, the printout is read, the contractions have become regular, the news has gone out. */
export const NOTE_AT = 0.55;
export const READ_AT = 0.55;
export const REGULAR_AT = 0.6;
export const SENT_AT = 0.55;
/** Share of the first stop's hold at which the check-up stones are pointed out. */
export const CHECKUP_AT = 0.4;
/** The stops where the app uses AI. */
export const AI_STOPS: readonly PathStopId[] = ["food", "scan"];
