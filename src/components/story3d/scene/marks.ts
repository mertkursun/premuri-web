import { KEY } from "../stops";
import { eventProgress, stopPresence } from "../timeline";
import { badge, bar, check, heartbeat, notice, pill, plus, pop, sheet } from "./icons";
import { GEO, glow, group, part, type Stage } from "./kit";
import { AT, after, beside, between } from "./events";
import type { Vec3 } from "./layout";
import { PAPER_COLOR, RECORDING_COLOR } from "./palette";

const VOICE_BARS = [-0.2, -0.07, 0.07, 0.2] as const;
/** Icon size per shot: wide shots need larger icons to read from across the region. */
const SIZE = { wide: 2.6, close: 1.25 } as const;

/** Daytime events (stops 1-4): each icon appears, changes and leaves as a function of scroll. */
export function addDayMarks(stage: Stage): void {
  const { palette } = stage;
  const care = palette.thread;
  const icon = (stop: number, at: Vec3, size: number, show: (ev: number) => number, child: Parameters<typeof pop>[2]) =>
    pop(stage, { at, isIcon: true, amount: (pos) => stopPresence(pos, stop) * show(eventProgress(pos, stop)) * size }, child);

  /* 1. Dose due, then marked "taken". */
  const door = beside("gran", 0.6, 0.8);
  icon(KEY.dose, door, SIZE.wide, (ev) => 1 - after(ev, AT.dose.taken - 0.04), badge(PAPER_COLOR, pill(care, palette.lamp)));
  icon(KEY.dose, door, SIZE.wide, (ev) => after(ev, AT.dose.taken), badge(palette.lamp, check(palette.ink)));

  /* 2. A blood-pressure reading is taken, then saved. */
  icon(KEY.vitals, beside("gran"), SIZE.close, (ev) => between(ev, AT.vitals.shown, AT.vitals.saved - 0.04), badge(PAPER_COLOR, heartbeat(care)));
  icon(KEY.vitals, beside("gran"), SIZE.close, (ev) => after(ev, AT.vitals.saved), badge(care, heartbeat(PAPER_COLOR)));

  /* Appointment: your sibling adds it (a "+" at their door), then it is saved. */
  const siblingDoor = beside("sibling", 0.4, 0.6);
  icon(KEY.appt, siblingDoor, SIZE.wide, (ev) => 1 - after(ev, AT.appt.saved - 0.02), badge(PAPER_COLOR, plus(care)));
  icon(KEY.appt, siblingDoor, SIZE.wide, (ev) => after(ev, AT.appt.saved), badge(care, check(PAPER_COLOR)));

  /* Care note: a sheet at the mother's door once the caregiver saves the day's note. */
  icon(KEY.notes, beside("gran", 0.4, 0.6), SIZE.close, (ev) => after(ev, AT.notes.saved), sheet(PAPER_COLOR, care));

  /* 3. Hospital: the visit is being recorded (red dot, moving level bars), then the summary sheet is ready. */
  const clinic = beside("hospital", 0.2);
  const bars = VOICE_BARS.map((x) => group([bar({ x: x + 0.08, width: 0.08, height: 0.46, color: palette.ink })]));
  stage.onFrame((_pos, time) => bars.forEach((node, index) => node.scale.set(1, 0.35 + 0.65 * Math.abs(Math.sin(time * 5.5 + index * 1.3)), 1)));
  const dot = part(GEO.disc, glow(RECORDING_COLOR), { at: [-0.3, 0, 0.03], scale: 0.1 });
  icon(KEY.visit, clinic, SIZE.close, (ev) => between(ev, AT.visit.recording, AT.visit.summary - 0.08), badge(PAPER_COLOR, [dot, ...bars], 0.56));
  icon(KEY.visit, clinic, SIZE.close, (ev) => after(ev, AT.visit.summary), group([sheet(PAPER_COLOR, care), group([badge(care, check(PAPER_COLOR), 0.26)], [0.34, -0.4, 0.04])]));

  /* 4. Pharmacy: box framed, flash, medication added, then a heads-up about a possible interaction. */
  const pharmacy = beside("pharmacy");
  icon(KEY.pharmacy, pharmacy, SIZE.close, (ev) => 1 - after(ev, AT.pharmacy.added - 0.02), sheet(PAPER_COLOR, care, 0.8, 0.62));
  icon(KEY.pharmacy, pharmacy, SIZE.close, (ev) => between(ev, AT.pharmacy.framed, AT.pharmacy.added - 0.06), part(GEO.ring, glow(palette.ink), { scale: 0.72 }));
  icon(KEY.pharmacy, pharmacy, SIZE.close, (ev) => between(ev, AT.pharmacy.flash - 0.02, AT.pharmacy.flash + 0.02) * 1.4, part(GEO.disc, glow(PAPER_COLOR, 0.9), { at: [0, 0, 0.06] }));
  icon(KEY.pharmacy, pharmacy, SIZE.close, (ev) => between(ev, AT.pharmacy.added, AT.pharmacy.warned - 0.06), badge(care, plus(PAPER_COLOR)));
  icon(KEY.pharmacy, pharmacy, SIZE.close, (ev) => after(ev, AT.pharmacy.warned), badge(palette.lamp, notice(palette.ink)));
}
