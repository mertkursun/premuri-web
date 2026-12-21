import { Color, DirectionalLight, HemisphereLight } from "three";
import type { Stage } from "../../scene/kit";
import { lerp } from "../../timeline";
import { personalKey } from "../stops";

interface LightKey { sky: Color; ground: Color; fill: number; sun: Color; sunPower: number }

const key = (sky: string, ground: string, fill: number, sun: string, sunPower: number): LightKey => ({
  sky: new Color(sky), ground: new Color(ground), fill, sun: new Color(sun), sunPower,
});

const DAY = key("#ffffff", "#bcc4ea", 2.2, "#fff4e2", 1.7);
const NIGHT = key("#3a417c", "#12142b", 1.0, "#7d8fe0", 0.5);
const CLOSING = key("#5a5fa8", "#1a1c3a", 1.35, "#9aa6f0", 0.7);

/** Light per camera key: day, the SOS night, a morning, then the closing night. */
const LIGHT_KEYS: readonly LightKey[] = [DAY, DAY, DAY, DAY, DAY, DAY, NIGHT, DAY, DAY, CLOSING];

/** How dark it is (0 day, 1 the SOS night) at a story position; lit windows and glows follow it. */
export function darkness(pos: number): number {
  const at = personalKey(pos);
  const index = Math.min(LIGHT_KEYS.length - 2, Math.floor(at));
  const dark = (k: number): number => (LIGHT_KEYS[k] === DAY ? 0 : 1);
  return lerp(dark(index), dark(index + 1), at - index);
}

/** Hemisphere fill plus one sun on the viewer's side; both follow the camera key. No shadow maps. */
export function addRingLight(stage: Stage): void {
  const fill = new HemisphereLight("#ffffff", "#c9d0ea", 2);
  const sun = new DirectionalLight("#ffffff", 1.5);
  sun.position.set(6, 15, 16);
  stage.root.add(fill, sun);
  stage.onFrame((pos) => {
    const at = personalKey(pos);
    const index = Math.min(LIGHT_KEYS.length - 2, Math.floor(at));
    const [from, to, t] = [LIGHT_KEYS[index], LIGHT_KEYS[index + 1], at - index];
    fill.color.lerpColors(from.sky, to.sky, t);
    fill.groundColor.lerpColors(from.ground, to.ground, t);
    fill.intensity = lerp(from.fill, to.fill, t);
    sun.color.lerpColors(from.sun, to.sun, t);
    sun.intensity = lerp(from.sunPower, to.sunPower, t);
  });
}
