import { Color, Mesh, QuadraticBezierCurve3, TubeGeometry, Vector3, type Group } from "three";
import { GEO, glow, group, part, type Stage } from "./kit";
import { dusk } from "./lights";
import { PULSE_CORE_COLOR } from "./palette";
import { THREADS, threadControl, type ThreadSpec } from "./threads";
import { world } from "./worldState";

const TUBE_SEGMENTS = 40;
const TUBE_SIDES = 5;
const GLOW_SCALE = 2.6;
const GLOW_OPACITY = 0.22;
/** A pulse is a short comet: a bright head and a tail of shrinking beads. */
const COMET_BEADS = 4;
const BEAD_SPACING = 0.018;
const PULSE_SPEED = 0.42;
const PULSE_HEAD_SCALE = 4.2;
const PULSE_HALO_RATIO = 2.1;
const HIDDEN = 0.001;
/** After dark the thread pales toward white so it glows against the night ground instead of sinking into it. */
const NIGHT_PALE = 0.5;
const WHITE = new Color("#ffffff");

/** One glowing thread to the phone, with a light pulse that travels along it on events. */
function thread(stage: Stage, spec: ThreadSpec): Group {
  const color = stage.palette.thread;
  const curve = new QuadraticBezierCurve3(new Vector3(...spec.from), new Vector3(...threadControl(spec)), new Vector3(...spec.to));
  const core = glow(color, 0.99);
  const halo = glow(color, GLOW_OPACITY);
  const dayTone = new Color(color);
  const nightTone = dayTone.clone().lerp(WHITE, NIGHT_PALE);
  const beads = Array.from({ length: COMET_BEADS }, (_, index) => {
    const bead = group([part(GEO.orb, glow(index === 0 ? PULSE_CORE_COLOR : color))]);
    if (index === 0) bead.add(part(GEO.orb, glow(color, 0.35), { scale: PULSE_HALO_RATIO }));
    bead.visible = false;
    return bead;
  });
  const root = group([
    new Mesh(new TubeGeometry(curve, TUBE_SEGMENTS, spec.radius, TUBE_SIDES), core),
    new Mesh(new TubeGeometry(curve, TUBE_SEGMENTS, spec.radius * GLOW_SCALE, TUBE_SIDES), halo),
    ...beads,
  ]);
  stage.onFrame((pos, time) => {
    const opacity = spec.opacity(pos) * world.story;
    root.visible = opacity > HIDDEN;
    if (!root.visible) return;
    core.opacity = opacity;
    core.color.lerpColors(dayTone, nightTone, dusk(pos));
    halo.opacity = opacity * GLOW_OPACITY;
    const strength = spec.pulse(pos);
    const head = (time * PULSE_SPEED + spec.phase) % 1;
    beads.forEach((bead, index) => {
      const at = head - index * BEAD_SPACING;
      bead.visible = strength > HIDDEN && at > 0;
      if (!bead.visible) return;
      curve.getPoint(at, bead.position);
      /* Ease in and out at the ends so the pulse leaves the house and lands on the phone softly. */
      const ends = Math.min(1, at * 12, (1 - at) * 12);
      bead.scale.setScalar(spec.radius * PULSE_HEAD_SCALE * strength * ends * (1 - index / (COMET_BEADS + 1)));
    });
  });
  return root;
}

export function addThreads(stage: Stage): void {
  THREADS.forEach((spec) => stage.root.add(thread(stage, spec)));
}
