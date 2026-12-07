import { Color } from "three";
import { GEO, glow, part, type Stage } from "../../scene/kit";
import { eventProgress, ramp, stopPresence } from "../../timeline";
import { RING_RADIUS, TILE, okayAmount, onRing, tileAngle } from "../days";
import { PERSONAL_KEY, PERSONAL_STOPS } from "../stops";
import { readRingPalette } from "./colors";
import { addContacts, drawContact } from "./contacts";
import { ringOf, standing } from "./ring";

const HIDDEN = 0.01;
const SOS_DAY = PERSONAL_STOPS[PERSONAL_KEY.sos - 1].day;
const FLAT: readonly [number, number, number] = [-Math.PI / 2, 0, 0];

/** Day 19, night: the tile pulses red, threads run from it to the emergency contacts outside the ring; the morning after they turn to the okay colour. */
export function addSos(stage: Stage): void {
  const palette = readRingPalette();
  const ring = ringOf();
  const angle = tileAngle(SOS_DAY);
  const [alert, okay] = [new Color(palette.alert), new Color(palette.okay)];
  const halo = glow(palette.alert, 0.9);
  const pulse = part(GEO.ring, halo, { turn: [...FLAT] });
  ring.add(pulse);
  const lines = addContacts(ring, angle, palette.alert);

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
    lines.forEach((line) => {
      drawContact(line, presence, sent);
      line.material.color.lerpColors(alert, okay, marked);
    });
  });
}
