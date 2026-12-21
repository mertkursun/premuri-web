import type { AreaId } from "../../config/areas";

/**
 * What the hub remembers during one visit of the page, in memory only: the stories already watched and the one just left. Nothing is
 * stored, so a reload starts with all five unwatched.
 */
const visit: { seen: readonly AreaId[]; from: Return | null; hasLeftMap: boolean } = { seen: [], from: null, hasLeftMap: false };

export const seenAreas = (): readonly AreaId[] => visit.seen;
export function markSeen(area: AreaId): void {
  if (!visit.seen.includes(area)) visit.seen = [...visit.seen, area];
}
/** How the visitor comes back to the hub: from which story, and whether its own pull-out already brought the camera home ("landed"). */
export interface Return { area: AreaId; isLanded: boolean }
/** The story the visitor is in: the hub opens at that house when they come back, by a key or by the back button. */
export const setCameFrom = (area: AreaId, isLanded = false): void => { visit.from = { area, isLanded }; };
export const cameFrom = (): Return | null => visit.from;
export const clearCameFrom = (): void => { visit.from = null; };
/**
 * The visitor has left the map for the sections under it (the exit button, or by scrolling past the hub): from then on scrolling on
 * the hub no longer opens stories. Opening a story by hand joins the map again.
 */
export const setLeftMap = (hasLeft: boolean): void => { visit.hasLeftMap = hasLeft; };
export const hasLeftMap = (): boolean => visit.hasLeftMap;
