/** Scroll moments of the pregnancy story that its scene, its labels and its phone screens share (no three.js). */

/** The stops in order: weeks 5, 8, 12, 14, 18, 20, 28, 30, 33, 35 and 40, then what comes after the birth (at the hospital's door). */
export const PATH_STOP_IDS = ["start", "week", "checkups", "food", "photo", "scan", "kicks", "call", "mind", "bag", "labor", "closing"] as const;
export type PathStopId = (typeof PATH_STOP_IDS)[number];
/** Camera key (1-based; 0 is the opening) of each stop. */
export const PATH_KEY = Object.fromEntries(PATH_STOP_IDS.map((id, index) => [id, index + 1])) as Record<PathStopId, number>;
/** Shares of a stop's hold (0..1): the note is written, the printout is read, the ten movements are counted, the news has gone out. */
export const NOTE_AT = 0.55;
export const READ_AT = 0.55;
export const COUNTED_AT = 0.55;
export const SENT_AT = 0.55;
/** Share of the labour stop's hold by which the last stones beat evenly. */
export const REGULAR_AT = 0.3;
/** Share of the check-up stop's hold at which the check-up stones are pointed out. */
export const CHECKUP_AT = 0.4;
/** The stops where the app uses AI. */
export const AI_STOPS: readonly PathStopId[] = ["food", "scan"];
