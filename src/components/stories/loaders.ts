import type { AreaId } from "../../config/areas";

/** Code of the interior stories, fetched when one is chosen (the care story plays on the map itself and ships with the page). */
export const STORY_LOADERS = {
  personal: () => import("./PersonalStory"),
  baby: () => import("./BabyStory"),
  dial: () => import("./DialStory"),
  pregnancy: () => import("./PathStory"),
} as const;

const SCENE_LOADERS = {
  personal: () => import("../story3d/personal/scene/PersonalCanvas"),
  baby: () => import("../story3d/baby/scene/BabyCanvas"),
  dial: () => import("../story3d/dial/scene/DialCanvas"),
} as const;

/** Fetches a story's code ahead of opening it, so it is there when the hub's flight lands. */
export function preloadStory(area: AreaId): Promise<unknown> {
  if (area === "care") return Promise.resolve();
  /* The pregnancy story's scene is on the map already: only its page is fetched. */
  if (area === "pregnancy") return STORY_LOADERS.pregnancy();
  const kind = area === "cycle" ? "dial" : area;
  /* The scene's own chunk too: the story comes out of its house the moment the camera is there. */
  return Promise.all([STORY_LOADERS[kind](), SCENE_LOADERS[kind]()]);
}

/** While the hub is idle: every story's code is fetched and the interiors' renderer and scenes are built, so opening a story builds nothing. */
export function prewarmStories(): void {
  void Promise.all([...Object.values(STORY_LOADERS), ...Object.values(SCENE_LOADERS)].map((load) => load()))
    .then(() => Promise.all([import("../story3d/scene/warm"), import("../story3d/personal/scene/ringSpec"), import("../story3d/baby/scene/roomSpec"), import("../story3d/dial/scene/dialSpec")] as const))
    .then(([{ prewarm }, { RING_SPEC }, { ROOM_SPEC }, { DIAL_SPEC }]) => prewarm([RING_SPEC, ROOM_SPEC, DIAL_SPEC]))
    .catch(() => undefined);
}
