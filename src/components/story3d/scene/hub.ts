import { GEO, glow, group, part, type Stage } from "./kit";
import { HUB_SIBLING, HUB_YOU, type Vec3 } from "./layout";
import { hubActivity, type ThreadEnd } from "./threads";
import { FACING } from "./view";
import { world } from "./worldState";

const PHONE = { width: 1, height: 1.9, depth: 0.14, bezel: 0.12 } as const;
const HALO_RADIUS = 1.3;
const BOB_HEIGHT = 0.14;
const BOB_SPEED = 1.1;
const BEAT_SPEED = 5;
const REST_GLOW = 0.12;
/** The phones are landmarks too: drawn large enough to read from across the region. */
const PHONE_SCALE = 1.5;
const HIDDEN = 0.001;

/** A phone floating over a home, with one notification row; it beats when something arrives. */
function phone(stage: Stage, at: Vec3, end: ThreadEnd, phase: number): void {
  const { palette } = stage;
  const front = PHONE.depth / 2;
  const halo = glow(palette.lamp, REST_GLOW);
  const face = group([
    part(GEO.disc, halo, { at: [0, 0, -0.2], scale: HALO_RADIUS }),
    part(GEO.box, glow(palette.ink), { scale: [PHONE.width, PHONE.height, PHONE.depth] }),
    part(GEO.box, glow("#ffffff"), { at: [0, 0, front], scale: [PHONE.width - PHONE.bezel, PHONE.height - PHONE.bezel, 0.02] }),
    part(GEO.box, glow(palette.thread), { at: [0, 0.3, front + 0.02], scale: [0.62, 0.3, 0.02] }),
    part(GEO.box, glow(palette.lamp), { at: [-0.1, -0.12, front + 0.02], scale: [0.42, 0.14, 0.02] }),
  ]);
  face.rotation.set(FACING[0], FACING[1], FACING[2], "YXZ");
  const root = group([face], at);
  stage.root.add(root);
  stage.onFrame((pos, time) => {
    root.visible = world.story > HIDDEN;
    if (!root.visible) return;
    const activity = hubActivity(pos, end);
    const beat = 0.5 + 0.5 * Math.sin(time * BEAT_SPEED);
    root.position.y = at[1] + Math.sin(time * BOB_SPEED + phase) * BOB_HEIGHT;
    root.scale.setScalar(PHONE_SCALE * world.story * (1 + activity * beat * 0.08));
    halo.opacity = REST_GLOW + activity * (0.2 + beat * 0.2);
  });
}

/** The two places every thread ends: your phone and your sibling's. */
export function addHub(stage: Stage): void {
  phone(stage, HUB_YOU, "you", 0);
  phone(stage, HUB_SIBLING, "sibling", 1.7);
}
