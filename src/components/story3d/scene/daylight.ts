import { Color, DirectionalLight, HemisphereLight, SRGBColorSpace } from "three";
import { blendSky, toRgb, type Dawn, type Rgb } from "../skyRamp";
import { DAWN_COLORS, SKY_COLORS } from "../stops";
import { KEY_COUNT, cameraKey, lerp } from "../timeline";
import type { Stage } from "./kit";
import { world } from "./worldState";

interface LightKey { sky: Color; ground: Color; fill: number; sun: Color; sunPower: number }

const key = (sky: string, ground: string, fill: number, sun: string, sunPower: number): LightKey => ({
  sky: new Color(sky), ground: new Color(ground), fill, sun: new Color(sun), sunPower,
});

const DAWN = key("#ffeef2", "#b9b4dc", 2.0, "#ffd9c4", 1.5);
const MORNING = key("#fff8f0", "#bcbbe0", 2.1, "#ffecd2", 1.7);
const NOON = key("#ffffff", "#bcc4ea", 2.2, "#ffffff", 1.8);
const AFTERNOON = key("#fff6ea", "#c2bcd8", 2.1, "#ffe2bd", 1.7);
const EVENING = key("#8f86d8", "#352d6a", 1.8, "#ff9d7a", 1.1);
/* The late evening: the dusk has deepened, the night has not fallen yet. */
const LATE = key("#6c68c0", "#252256", 1.55, "#d98f96", 0.85);
const NIGHT = key("#3a417c", "#12142b", 1.15, "#7d8fe0", 0.55);

/** Light per camera key: intro, dose, vitals, appt, visit, pharmacy, duty, late, night, notes, tasks, closing. */
const LIGHT_KEYS: readonly LightKey[] = [DAWN, MORNING, MORNING, MORNING, NOON, AFTERNOON, EVENING, LATE, NIGHT, NIGHT, NIGHT, NIGHT];

const HAZE_KEYS = SKY_COLORS.map((color) => new Color(color));
const SKY_DAWN: Dawn = { day: toRgb(SKY_COLORS[0]), rose: toRgb(DAWN_COLORS.rose), indigo: toRgb(DAWN_COLORS.indigo) };
const SCRATCH = { r: 0, g: 0, b: 0 };

/** The sun stays on the viewer's side and off the diagonal, so the two visible faces of every block shade differently. */
const SUN_EAST = 9;
const SUN_WEST = -5;
const SUN_HEIGHT = 15;
const SUN_FRONT = 16;

const readHaze = (color: Color): Rgb => {
  color.getRGB(SCRATCH, SRGBColorSpace);
  return [SCRATCH.r, SCRATCH.g, SCRATCH.b];
};

/** Hemisphere fill plus one sun; both follow the camera key, so the day follows the scroll. No shadow maps. */
export function addDaylight(stage: Stage): void {
  const fill = new HemisphereLight("#ffffff", "#c9d0ea", 2);
  const sun = new DirectionalLight("#ffffff", 1.5);
  stage.root.add(fill, sun);
  stage.onFrame((pos) => {
    const at = cameraKey(pos);
    const index = Math.min(KEY_COUNT - 2, Math.floor(at));
    const [from, to, t] = [LIGHT_KEYS[index], LIGHT_KEYS[index + 1], at - index];
    fill.color.lerpColors(from.sky, to.sky, t);
    fill.groundColor.lerpColors(from.ground, to.ground, t);
    fill.intensity = lerp(from.fill, to.fill, t);
    sun.color.lerpColors(from.sun, to.sun, t);
    sun.intensity = lerp(from.sunPower, to.sunPower, t);
    stage.haze.color.lerpColors(HAZE_KEYS[index], HAZE_KEYS[index + 1], t);
    /* The bare hub map keeps the opening's morning light. */
    const bare = 1 - world.story;
    if (bare > 0) {
      fill.color.lerp(DAWN.sky, bare);
      fill.groundColor.lerp(DAWN.ground, bare);
      fill.intensity = lerp(fill.intensity, DAWN.fill, bare);
      sun.color.lerp(DAWN.sun, bare);
      sun.intensity = lerp(sun.intensity, DAWN.sunPower, bare);
      /* The haze is the sky's colour: it returns to morning through the same dawn as the CSS sky. */
      const [r, g, b] = blendSky(SKY_DAWN, readHaze(stage.haze.color), world.story);
      stage.haze.color.setRGB(r, g, b, SRGBColorSpace);
    }
    sun.position.set(lerp(SUN_EAST, SUN_WEST, (at * world.story) / (KEY_COUNT - 1)), SUN_HEIGHT, SUN_FRONT);
  });
}
