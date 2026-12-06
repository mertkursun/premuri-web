/**
 * How much of a story is on the map (no three.js). 1: the story as written. 0: the bare region of the home page hub (morning light, no
 * people, threads, phones, icons or labels). The home page's world scene sets it every frame; every other scene leaves it at 1.
 */
export const world = { story: 1 };

/**
 * How far an interior story (ring, nursery, dial) has come out of its house on the live map: 0 it is still the house, 1 the story as
 * written. Its host drives it (timed on the way in, by the scroll on the way out); the interior scene and the map both read it.
 */
export const emergence: { area: string | null; amount: number } = { area: null, amount: 0 };
/** A scene shown by itself (no map under it) is whole. */
export const emergeAmount = (): number => (emergence.area === null ? 1 : emergence.amount);
