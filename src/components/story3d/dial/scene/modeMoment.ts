import { type MeshBasicMaterial } from "three";
import { HIDDEN, show } from "../../scene/facing";
import { GEO, glow, group, part, type Stage } from "../../scene/kit";
import { ramp } from "../../timeline";
import { MOMENT, eventOf, presenceOf } from "../stops";
import { CYCLE_AT } from "../spots";
import { FERTILE, around } from "../world";
import { PAPER_COLOR, type DialPalette } from "./colors";
import { rigOf } from "./rig";

const TURN = Math.PI * 2;
/** The five tracking modes on the card; the second one (trying to conceive) is the one picked. */
const MODES = 5;
const PICKED = 1;
const ROW = { step: 0.21, width: 0.9, height: 0.12, dim: "#d9dcef" } as const;
/** Dashes of the estimated fertile window, drawn one after the other. */
const DASHES = 8;
const DASH = { drawn: 0.6, width: 0.1, lift: 0.1 } as const;
/** When the card shows, when the mode is picked and when the window starts to draw (shares of the stop's hold). */
const AT = { card: [0.04, 0.18], picked: [0.26, 0.36], window: 0.4 } as const;

/**
 * Your stage: a card with the five tracking modes, one picked; then the estimated fertile window draws itself inside the track,
 * dashed like every estimate on the dial. It leaves with the stop: no other mode is shown with it.
 */
export function addMode(stage: Stage, palette: DialPalette): void {
  const rows = Array.from({ length: MODES }, (_, index) =>
    part(GEO.box, glow(index === PICKED ? palette.lamp : ROW.dim), { at: [0.1, ((MODES - 1) / 2 - index) * ROW.step, 0.04], scale: [ROW.width, ROW.height, 0.01] }));
  const marks = rows.map((row, index) => part(GEO.disc, glow(index === PICKED ? palette.lamp : ROW.dim), { at: [-0.52, row.position.y, 0.04], scale: 0.06 }));
  const sheet = group([part(GEO.box, glow(PAPER_COLOR), { scale: [1.5, 1.3, 0.05] }), ...rows, ...marks], CYCLE_AT.mode);
  const step = (FERTILE.to - FERTILE.from) / DASHES;
  const dashes = Array.from({ length: DASHES }, (_, index) => {
    const share = FERTILE.from + (index + 0.5) * step;
    const dash = part(GEO.box, glow(palette.lamp), { at: [...around(share, FERTILE.radius), DASH.lift], scale: [step * TURN * FERTILE.radius * DASH.drawn, DASH.width, 0.03] });
    dash.rotation.z = -share * TURN;
    return dash;
  });
  rigOf(stage).frame.add(sheet, ...dashes);
  const picked = [rows[PICKED], marks[PICKED]].map((mesh) => mesh.material as MeshBasicMaterial);
  stage.onFrame((pos) => {
    const [presence, event] = [presenceOf("mode", pos), eventOf("mode", pos)];
    show(sheet, presence * ramp(event, AT.card[0], AT.card[1]));
    picked.forEach((material) => { material.opacity = 0.3 + 0.7 * ramp(event, AT.picked[0], AT.picked[1]); });
    const drawn = ramp(event, AT.window, MOMENT.window) * DASHES;
    dashes.forEach((dash, index) => { dash.visible = presence > HIDDEN && drawn > index + 0.5; });
  });
}
