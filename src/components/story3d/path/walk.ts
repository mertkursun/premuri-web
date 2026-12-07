/**
 * How much of the pregnancy story's path is on the map (no three.js, no React): `share` 0 on the bare hub, 1 in the story; `pos` is
 * the story position (0..8) the camera and the stones follow; `isHoming` while the story's end pulls the camera back to the hub. The live map's spec sets both every frame; the stones, the labels, the
 * hub's pointers and the HTML sky read them.
 */
export const walk = { share: 0, pos: 0, isHoming: false };
