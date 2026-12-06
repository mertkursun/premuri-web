import { Color, Mesh, QuadraticBezierCurve3, TubeGeometry, Vector3 } from "three";
import { GEO, glow, group, lit, part, type Stage } from "../../scene/kit";
import { eventProgress, ramp, stopPresence } from "../../timeline";
import { CONTACTS, RING_RADIUS, TILE, okayAmount, onRing, tileAngle } from "../days";
import { PERSONAL_KEY, PERSONAL_STOPS } from "../stops";
import { PERSON_COLORS, PERSON_SKIN_COLOR, PLAZA_COLOR, readRingPalette } from "./colors";
import { ringOf, standing } from "./ring";

const HIDDEN = 0.01;
const SOS_DAY = PERSONAL_STOPS[PERSONAL_KEY.sos - 1].day;
const THREAD_SEGMENTS = 36;
const FLAT: readonly [number, number, number] = [-Math.PI / 2, 0, 0];

/** Day 19, night: the tile pulses red, threads run from it to the emergency contacts outside the ring; once "İyiyim" is marked they turn to the okay colour. */
export function addSos(stage: Stage): void {
  const palette = readRingPalette();
  const ring = ringOf();
  const angle = tileAngle(SOS_DAY);
  const [alert, okay] = [new Color(palette.alert), new Color(palette.okay)];
  const halo = glow(palette.alert, 0.9);
  const pulse = part(GEO.ring, halo, { turn: [...FLAT] });
  ring.add(pulse);
  const source = new Vector3(...onRing(angle, RING_RADIUS, TILE.height + TILE.lift * 0.5));

  const lines = [-1, 1].map((side, index) => {
    const at = onRing(angle + side * CONTACTS.spread, CONTACTS.radius);
    const person = group([
      part(GEO.disc, lit(PLAZA_COLOR), { at: [0, 0.02, 0], turn: [...FLAT], scale: 0.9 }),
      part(GEO.body, lit(PERSON_COLORS[index]), { at: [0, 0.55, 0], scale: 2.2 }),
      part(GEO.orb, lit(PERSON_SKIN_COLOR), { at: [0, 1.35, 0], scale: 0.3 }),
    ], at);
    const end = new Vector3(at[0], 1.1, at[2]);
    const control = source.clone().lerp(end, 0.5).setY(3.4);
    const geometry = new TubeGeometry(new QuadraticBezierCurve3(source, control, end), THREAD_SEGMENTS, 0.075, 5);
    const material = glow(palette.alert, 0.99);
    const thread = new Mesh(geometry, material);
    ring.add(person, thread);
    return { person, thread, geometry, material, total: geometry.index?.count ?? 0 };
  });

  stage.onFrame((pos, time) => {
    const presence = stopPresence(pos, PERSONAL_KEY.sos) * standing();
    const event = eventProgress(pos, PERSONAL_KEY.sos);
    const marked = okayAmount(pos);
    const beat = (time * 0.9) % 1;
    pulse.visible = presence > HIDDEN && marked < 0.98;
    pulse.position.set(...onRing(angle, RING_RADIUS, TILE.height + TILE.lift * presence + 0.05));
    pulse.scale.setScalar(1.3 + beat * 1.1);
    halo.opacity = presence * (1 - beat) * (1 - marked);
    const sent = ramp(event, 0.16, 0.46);
    lines.forEach(({ person, thread, geometry, material, total }) => {
      person.visible = presence > HIDDEN;
      person.scale.setScalar(Math.max(HIDDEN, presence));
      thread.visible = presence > HIDDEN && sent > HIDDEN;
      geometry.setDrawRange(0, Math.floor((total * sent) / 6) * 6);
      material.color.lerpColors(alert, okay, marked);
      material.opacity = presence;
    });
  });
}
