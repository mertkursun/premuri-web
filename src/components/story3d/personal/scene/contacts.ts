import { Mesh, QuadraticBezierCurve3, TubeGeometry, Vector3, type Group, type MeshBasicMaterial } from "three";
import { GEO, glow, group, lit, part } from "../../scene/kit";
import { CONTACTS, RING_RADIUS, TILE, onRing } from "../days";
import { PERSON_COLORS, PERSON_SKIN_COLOR, PLAZA_COLOR } from "./colors";

const HIDDEN = 0.01;
const THREAD_SEGMENTS = 36;
const FLAT: readonly [number, number, number] = [-Math.PI / 2, 0, 0];
/** Either side of the day's tile: the first contact, then the next. */
export const CONTACT_SIDES = [-1, 1] as const;

export interface ContactLine { person: Group; thread: Mesh; geometry: TubeGeometry; material: MeshBasicMaterial; total: number }

/** Two emergency contacts standing outside the ring by a day's tile, each with a thread from the tile that can be drawn out to them. */
export function addContacts(ring: Group, angle: number, color: string): ContactLine[] {
  const source = new Vector3(...onRing(angle, RING_RADIUS, TILE.height + TILE.lift * 0.5));
  return CONTACT_SIDES.map((side, index) => {
    const at = onRing(angle + side * CONTACTS.spread, CONTACTS.radius);
    const person = group([
      part(GEO.disc, lit(PLAZA_COLOR), { at: [0, 0.02, 0], turn: [...FLAT], scale: 0.9 }),
      part(GEO.body, lit(PERSON_COLORS[index]), { at: [0, 0.55, 0], scale: 2.2 }),
      part(GEO.orb, lit(PERSON_SKIN_COLOR), { at: [0, 1.35, 0], scale: 0.3 }),
    ], at);
    const end = new Vector3(at[0], 1.1, at[2]);
    const control = source.clone().lerp(end, 0.5).setY(3.4);
    const geometry = new TubeGeometry(new QuadraticBezierCurve3(source, control, end), THREAD_SEGMENTS, 0.075, 5);
    const material = glow(color, 0.99);
    const thread = new Mesh(geometry, material);
    ring.add(person, thread);
    return { person, thread, geometry, material, total: geometry.index?.count ?? 0 };
  });
}

/** Shows a contact (0..1) and draws their thread out to them (0..1). */
export function drawContact({ person, thread, geometry, material, total }: ContactLine, presence: number, sent: number): void {
  person.visible = presence > HIDDEN;
  person.scale.setScalar(Math.max(HIDDEN, presence));
  thread.visible = presence > HIDDEN && sent > HIDDEN;
  geometry.setDrawRange(0, Math.floor((total * sent) / 6) * 6);
  material.opacity = presence;
}
