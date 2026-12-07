import { type MeshBasicMaterial } from "three";
import { scanLight } from "../../scene/aiSignature";
import { HIDDEN, show, upright } from "../../scene/facing";
import { GEO, glow, group, lit, part, type Stage } from "../../scene/kit";
import type { Vec3 } from "../../scene/layout";
import { ramp } from "../../timeline";
import { MOMENT, eventOf, presenceOf } from "../stops";
import { CYCLE_AT } from "../spots";
import { DIAL, NEAR_SHARE, around } from "../world";
import { PAPER_COLOR, SLAB_COLOR, readDialPalette, type DialPalette } from "./colors";
import { addMode } from "./modeMoment";
import { card, hop } from "./props";
import { rigOf } from "./rig";

const FLOWS = 4;

/** First entry: a day card beside the first days; the flow and two symptoms are picked. */
function addLog(stage: Stage, palette: DialPalette): void {
  const drops = Array.from({ length: FLOWS }, (_, index) => part(GEO.disc, glow(index === 2 ? palette.halo[2] : "#e3ddea"), { at: [-0.45 + index * 0.3, 0.2, 0.04], scale: 0.1 }));
  const tags = [0, 1].map((index) => part(GEO.box, glow(palette.halo[1], 0.85), { at: [-0.27 + index * 0.56, -0.22, 0.04], scale: [0.46, 0.16, 0.01] }));
  const node = group([part(GEO.box, glow(PAPER_COLOR), { scale: [1.5, 1.05, 0.05] }), ...drops, ...tags], CYCLE_AT.log);
  rigOf(stage).frame.add(node);
  stage.onFrame((pos) => {
    const event = eventOf("entry", pos);
    show(node, presenceOf("entry", pos) * ramp(event, 0.04, 0.18));
    drops.forEach((drop, index) => drop.scale.setScalar(0.1 * ramp(event, 0.16 + index * 0.05, 0.24 + index * 0.05) * (index === 2 ? 1.35 : 1) + HIDDEN));
    tags.forEach((tag, index) => { tag.visible = event > 0.42 + index * 0.1; });
  });
}

/** Three cycles on: the AI light passes over the whole dial, then the summary and the questions write themselves on a card. */
function addSummary(stage: Stage, palette: DialPalette): void {
  const surface = upright();
  surface.scale.setScalar(3.5);
  const over = group([surface], [0, 0, 0.3]);
  const scan = scanLight(surface, palette.ai);
  const note = card(CYCLE_AT.summary, palette.ai, [1.3, 1.0, 1.15], 0.86);
  rigOf(stage).frame.add(over, note.node);
  stage.onFrame((pos) => {
    const [presence, event] = [presenceOf("pattern", pos), eventOf("pattern", pos)];
    over.visible = presence > HIDDEN;
    scan(event, 0.12, MOMENT.summary - 0.1);
    show(note.node, presence * ramp(event, MOMENT.summary - 0.14, MOMENT.summary));
    note.scan(0, 0, 1);
    note.write(ramp(event, MOMENT.summary - 0.05, MOMENT.summary + 0.32));
  });
}

/** The partner: a small phone beside the dial; the one update that is switched on leaves the "period is near" point and arrives there. */
function addPartner(stage: Stage, palette: DialPalette): void {
  const screen = glow(palette.lamp, 0.95);
  const rows = [0, 1, 2].map((index) => part(GEO.box, index === 0 ? screen : glow("#555a86"), { at: [0, 0.3 - index * 0.26, 0.07], scale: [0.5, 0.13, 0.01] }));
  const phone = group([part(GEO.box, lit(palette.ink), { scale: [0.78, 1.36, 0.1] }), part(GEO.box, glow("#262a4d"), { at: [0, 0, 0.055], scale: [0.66, 1.2, 0.01] }), ...rows], CYCLE_AT.partner);
  const news = part(GEO.orb, glow(palette.lamp), { scale: 0.13 });
  const from: Vec3 = [...around(NEAR_SHARE, DIAL.track), 0.34];
  rigOf(stage).frame.add(phone, news);
  stage.onFrame((pos) => {
    const [presence, event] = [presenceOf("partner", pos), eventOf("partner", pos)];
    show(phone, presence * ramp(event, 0.02, 0.16));
    const sent = ramp(event, 0.3, 0.56);
    news.visible = presence > HIDDEN && sent > 0 && sent < 1;
    news.position.set(...hop(from, CYCLE_AT.partner, sent));
    (rows[0].material as MeshBasicMaterial).opacity = 0.25 + 0.7 * ramp(event, 0.54, 0.62);
  });
}

/** Your record: a reminder bell for the method's dates, and the two places the data can live with the chosen one lit. */
function addRecord(stage: Stage, palette: DialPalette): void {
  const bell = group([part(GEO.disc, glow(PAPER_COLOR), { scale: 0.46 }), part(GEO.disc, glow(palette.lamp), { at: [0, 0, 0.02], scale: 0.2 })], CYCLE_AT.reminder);
  const pulse = part(GEO.ring, glow(palette.lamp, 0.7), { at: CYCLE_AT.reminder });
  const server = group([0, 1, 2].map((index) => part(GEO.box, glow(SLAB_COLOR), { at: [0, -0.2 + index * 0.2, 0], scale: [0.5, 0.13, 0.02] })), [-0.42, 0, 0.04]);
  const device = group([part(GEO.box, glow(palette.ink), { scale: [0.34, 0.6, 0.02] }), part(GEO.disc, glow(palette.lamp), { at: [0, 0, 0.02], scale: 0.08 })], [0.42, 0, 0.04]);
  const choice = part(GEO.ring, glow(palette.lamp), { at: [0.42, 0, 0.05], scale: 0.42 });
  const storage = group([part(GEO.box, glow(PAPER_COLOR), { scale: [1.8, 1.05, 0.05] }), server, device, choice], CYCLE_AT.storage);
  rigOf(stage).frame.add(bell, pulse, storage);
  stage.onFrame((pos, time) => {
    const [presence, event] = [presenceOf("ring", pos), eventOf("ring", pos)];
    const rung = presence * ramp(event, 0.04, 0.2);
    show(bell, rung);
    const beat = (time * 0.6) % 1;
    pulse.visible = rung > 0.5;
    pulse.scale.setScalar(0.46 + beat * 0.4);
    (pulse.material as MeshBasicMaterial).opacity = 0.7 * (1 - beat);
    show(storage, presence * ramp(event, 0.24, 0.4));
    choice.visible = event > 0.52;
  });
}

/** What happens on and beside the cycle dial, stop by stop. */
export function addCycleMoments(stage: Stage): void {
  const palette = readDialPalette();
  [addLog, addMode, addSummary, addPartner, addRecord].forEach((add) => add(stage, palette));
}
