import { Mesh, TorusGeometry, type MeshBasicMaterial } from "three";
import i18n from "../../../../i18n";
import { glow, group, type Stage } from "../../scene/kit";
import { clamp01, ramp } from "../../timeline";
import { DIAL_KEY, eventOf, dialKey } from "../stops";
import { CYCLE, HISTORY, cycleDay, cycleLit, cycleNumeral, cycleRange, cyclesKept, isPeriodDay } from "../world";
import { readDialPalette, type DialPalette } from "./colors";
import { buildRing } from "./ring";
import { rigOf } from "./rig";

const TURN = Math.PI * 2;
/** How far the dotted bezel turns per stop (radians). */
const BEZEL_TURN = 0.9;
const HISTORY_TUBE = 0.028;
const unit = (): string => i18n.t("areas:dial.days");

/** An arc of a thin ring, from one share of the turn to another (clockwise from the top). */
function arc(radius: number, tube: number, from: number, to: number, color: string, opacity = 1): Mesh {
  const mesh = new Mesh(new TorusGeometry(radius, tube, 6, 96, (to - from) * TURN), glow(color, opacity));
  mesh.rotation.z = Math.PI / 2 - to * TURN;
  return mesh;
}

/** The cycle dial: 28 days, the period drawn wide while it lasts, the dashed estimate at the top and the finished cycles behind it. */
function addCycle(stage: Stage, palette: DialPalette): void {
  const rig = rigOf(stage);
  const ring = buildRing({
    count: CYCLE.days, colors: palette.halo, wideCount: CYCLE.periodDays, dashColor: palette.ink, ink: palette.ink,
    labels: CYCLE.labels.map((day) => ({ text: String(day), share: (day - 0.5) / CYCLE.days })),
  });
  /* Finished cycles: thin rings behind the dial, each with its period marked. */
  const history = palette.halo.map((color, index) => {
    const radius = HISTORY.first + index * HISTORY.step;
    return group([arc(radius, HISTORY_TUBE, 0, 1, color, 0.75), arc(radius, HISTORY_TUBE * 2.2, 0, CYCLE.periodDays / CYCLE.days, color, 0.95)], [0, 0, -0.16 - index * 0.1]);
  });
  rig.frame.add(group([ring.node, ...history]));
  stage.onFrame((mine) => {
    const pos = mine;
    const day = cycleDay(mine);
    const range = cycleRange(mine);
    /* The first estimate appears once the first period has been logged. */
    const hasEstimate = dialKey(mine) < 0.5 || !isPeriodDay(day) || dialKey(mine) > DIAL_KEY.entry + 0.5 ? 1 : ramp(eventOf("entry", pos), 0.5, 0.7);
    ring.update({
      lit: cycleLit(mine), marker: cycleLit(mine), isWide: isPeriodDay(day), dash: [-range, range], dashAmount: hasEstimate,
      numeral: String(cycleNumeral(mine)), unit: unit(), glow: ramp(eventOf("ring", pos), 0.3, 0.6),
    }, mine * BEZEL_TURN);
    const kept = cyclesKept(mine);
    history.forEach((node, index) => {
      const amount = clamp01(kept - index);
      node.visible = amount > 0.01;
      node.scale.setScalar(0.94 + 0.06 * amount);
      node.children.forEach((child) => { ((child as Mesh).material as MeshBasicMaterial).opacity = amount * 0.8; });
    });
  });
}

export function addDials(stage: Stage): void {
  addCycle(stage, readDialPalette());
}
