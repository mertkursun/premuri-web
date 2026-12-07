import { Color } from "three";
import { GEO, glow, part, type Stage } from "../../scene/kit";
import { eventProgress, ramp, stopPresence } from "../../timeline";
import { RING_RADIUS, TILE, answeredAmount, onRing, tileAngle } from "../days";
import { MOMENT, PERSONAL_KEY } from "../stops";
import { readRingPalette } from "./colors";
import { addContacts, drawContact } from "./contacts";
import { HIDDEN, dayOf, onTile } from "./props";
import { ringOf, standing } from "./ring";

const FLAT: readonly [number, number, number] = [-Math.PI / 2, 0, 0];
/** The mornings before this one, each with its "İyiyim" mark. */
const MORNINGS = 6;
const MARK = { size: 0.2, y: 0.24, stagger: 0.07 } as const;
const THREAD_SPAN = 0.14;

/**
 * Day 16: the days before carry a small "İyiyim" mark each; this morning's stays an empty ring. The deadline passes, the tile pulses
 * (you are reminded first), a thread is drawn out to the first emergency contact, then to the next. You say "İyiyim": the mark lights,
 * the pulse stops and the threads turn to the okay colour.
 */
export function addCheckin(stage: Stage): void {
  const palette = readRingPalette();
  const ring = ringOf();
  const day = dayOf("checkin");
  const angle = tileAngle(day);
  const [lamp, okay] = [new Color(palette.lamp), new Color(palette.okay)];

  const marks = Array.from({ length: MORNINGS }, (_, index) => {
    const mark = part(GEO.orb, glow(palette.okay), { at: [0, MARK.y, 0], scale: MARK.size });
    onTile(stage, day - MORNINGS + index).add(mark);
    return mark;
  });
  const today = onTile(stage, day);
  const empty = part(GEO.ring, glow(palette.lamp), { at: [0, 0.06, 0], turn: [...FLAT], scale: 0.34 });
  const said = part(GEO.orb, glow(palette.okay), { at: [0, MARK.y + 0.1, 0], scale: MARK.size * 1.6 });
  today.add(empty, said);
  const halo = glow(palette.lamp, 0.9);
  const pulse = part(GEO.ring, halo, { turn: [...FLAT] });
  ring.add(pulse);
  const lines = addContacts(ring, angle, palette.lamp);
  const SENT_AT = [MOMENT.firstContact, MOMENT.nextContact] as const;

  stage.onFrame((pos, time) => {
    const presence = stopPresence(pos, PERSONAL_KEY.checkin) * standing();
    const event = eventProgress(pos, PERSONAL_KEY.checkin);
    const answered = answeredAmount(pos);
    const arrival = ramp(pos, PERSONAL_KEY.checkin - 0.7, PERSONAL_KEY.checkin - 0.5);
    marks.forEach((mark, index) => {
      const shown = presence * ramp(arrival * 0.6 + event * 2, index * MARK.stagger, index * MARK.stagger + 0.2);
      mark.visible = shown > HIDDEN;
      mark.scale.setScalar(MARK.size * shown);
    });
    empty.visible = presence > HIDDEN && answered < 0.98;
    empty.scale.setScalar(0.34 * presence * (1 - answered));
    said.visible = presence * answered > HIDDEN;
    said.scale.setScalar(MARK.size * 1.6 * presence * answered);

    const reminded = ramp(event, MOMENT.reminded, MOMENT.reminded + 0.06);
    const beat = (time * 0.7) % 1;
    pulse.visible = presence * reminded > HIDDEN && answered < 0.98;
    pulse.position.set(...onRing(angle, RING_RADIUS, TILE.height + TILE.lift * presence + 0.05));
    pulse.scale.setScalar(1.2 + beat * 0.9);
    halo.opacity = presence * reminded * (1 - beat) * (1 - answered);
    lines.forEach((line, index) => {
      drawContact(line, presence, ramp(event, SENT_AT[index], SENT_AT[index] + THREAD_SPAN));
      line.material.color.lerpColors(lamp, okay, answered);
    });
  });
}
