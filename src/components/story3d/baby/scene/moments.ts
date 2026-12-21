import type { Group, MeshBasicMaterial } from "three";
import { Color } from "three";
import { scanLight, textLines } from "../../scene/aiSignature";
import { GEO, glow, lit, part, type Stage } from "../../scene/kit";
import type { Vec3 } from "../../scene/layout";
import { eventProgress, ramp, stopPresence } from "../../timeline";
import { CALENDAR, onRightWall } from "../room";
import { AT } from "../spots";
import { BABY_KEY, MOMENT } from "../stops";
import { CELL_COLOR, GUIDE_COLOR, PAPER_COLOR, readRoomPalette, type RoomPalette } from "./colors";
import { HIDDEN, facing, show, upright } from "../../scene/facing";

/** A sheet facing the camera on which the shared AI signature plays: the scan passes, then the lines write themselves. */
export function aiSheet(stage: Stage, at: Vec3, palette: RoomPalette, lines: readonly number[]): { node: Group; play: (event: number, from: number, read: number) => void } {
  const node = facing(at);
  const sheet = upright();
  sheet.add(part(GEO.box, glow(PAPER_COLOR), { scale: [1.5, 0.05, 1.9] }));
  node.add(sheet);
  stage.root.add(node);
  const scan = scanLight(sheet, palette.ai);
  const write = textLines(sheet, palette.ai, lines, -0.35, 0.05);
  return { node, play: (event, from, read) => { scan(event, from, read); write(ramp(event, read - 0.05, read + 0.32)); } };
}

/** 03:10: the spoken sentence leaves as sound rings; the AI sheet turns it into rows to check. */
function addFeed(stage: Stage, palette: RoomPalette): void {
  const note = aiSheet(stage, AT.note, palette, [1.3, 0.9, 1.1]);
  const voice = facing(AT.voice);
  const rings = [0, 1, 2].map(() => part(GEO.ring, glow(palette.ai, 0.9)));
  voice.add(...rings);
  stage.root.add(voice);
  stage.onFrame((pos, time) => {
    const presence = stopPresence(pos, BABY_KEY.feed);
    const event = eventProgress(pos, BABY_KEY.feed);
    show(note.node, presence * ramp(event, 0.12, 0.3));
    note.play(event, 0.28, MOMENT.heard);
    const speaking = presence * (1 - ramp(event, MOMENT.heard - 0.1, MOMENT.heard));
    voice.visible = speaking > HIDDEN;
    rings.forEach((ring, index) => {
      const beat = (time * 0.8 + index / rings.length) % 1;
      ring.scale.setScalar(0.25 + beat * 0.6);
      (ring.material as MeshBasicMaterial).opacity = speaking * (1 - beat);
    });
  });
}

/** 03:40: a small clock starts beside the crib (the open sleep keeps counting). */
function addSleep(stage: Stage, palette: RoomPalette): void {
  const clock = facing(AT.clock);
  const hand = part(GEO.box, glow(palette.ink), { at: [0, 0.13, 0.02], scale: [0.05, 0.3, 0.01] });
  const pivot = facing([0, 0, 0]);
  pivot.rotation.set(0, 0, 0);
  pivot.add(hand);
  clock.add(part(GEO.disc, glow(PAPER_COLOR), { scale: 0.44 }), part(GEO.ring, glow(palette.area), { scale: 0.46 }), pivot);
  stage.root.add(clock);
  stage.onFrame((pos) => {
    show(clock, stopPresence(pos, BABY_KEY.sleep) * ramp(eventProgress(pos, BABY_KEY.sleep), 0.15, 0.35));
    pivot.rotation.z = -eventProgress(pos, BABY_KEY.sleep) * Math.PI * 1.5;
  });
}

/** 07:30: the other parent's phone shows the night as three rows. */
function addHandover(stage: Stage, palette: RoomPalette): void {
  const phone = facing(AT.phone);
  const rows = [palette.area, palette.blue, palette.ai].map((color, index) => part(GEO.box, glow(color), { at: [0, 0.24 - index * 0.22, 0.03], scale: [0.4, 0.13, 0.01] }));
  phone.add(part(GEO.box, lit(palette.ink), { scale: [0.62, 1.1, 0.06] }), part(GEO.box, glow(PAPER_COLOR), { at: [0, 0, 0.02], scale: [0.52, 0.96, 0.04] }), ...rows);
  stage.root.add(phone);
  stage.onFrame((pos) => {
    const event = eventProgress(pos, BABY_KEY.handover);
    show(phone, stopPresence(pos, BABY_KEY.handover));
    rows.forEach((row, index) => { row.visible = event > 0.2 + index * 0.18; });
  });
}

/** A later night: a thermometer and a small log card by the crib. The reading goes in as a row; then the row that opens the official list lights. */
function addFever(stage: Stage, palette: RoomPalette): void {
  const card = facing(AT.fever);
  const rows = [GUIDE_COLOR, GUIDE_COLOR, palette.blue].map((color, index) => part(GEO.box, glow(color), { at: [0.2, 0.34 - index * 0.3, 0.03], scale: [0.62, 0.11, 0.01] }));
  const tip = glow(palette.lamp, 0.99);
  card.add(
    part(GEO.box, glow(PAPER_COLOR), { scale: [1.35, 1.3, 0.04] }),
    part(GEO.box, glow(CELL_COLOR), { at: [-0.4, 0.1, 0.03], scale: [0.13, 0.7, 0.01] }),
    part(GEO.disc, tip, { at: [-0.4, -0.3, 0.04], scale: 0.13 }),
    ...rows,
  );
  stage.root.add(card);
  stage.onFrame((pos, time) => {
    const event = eventProgress(pos, BABY_KEY.fever);
    show(card, stopPresence(pos, BABY_KEY.fever) * ramp(event, 0.08, 0.25));
    tip.opacity = 0.8 + 0.19 * Math.sin(time * 1.4);
    rows[0].visible = event > 0.25;
    rows[1].visible = event > 0.38;
    rows[2].visible = event > MOMENT.signs;
  });
}

const TASK_ROWS = 3;
/** The afternoon: the other parent's phone holds the list; a new task lands at the top, assigned to them. */
function addTasks(stage: Stage, palette: RoomPalette): void {
  const phone = facing(AT.tasks);
  const fresh = glow(palette.area, 0.99);
  const rows = Array.from({ length: TASK_ROWS }, (_, index) => part(GEO.box, glow(GUIDE_COLOR), { at: [0.04, 0.02 - index * 0.2, 0.05], scale: [0.4, 0.11, 0.01] }));
  const ticks = rows.map((row) => part(GEO.disc, glow(PAPER_COLOR), { at: [-0.2, row.position.y, 0.06], scale: 0.05 }));
  phone.add(
    part(GEO.box, lit(palette.ink), { scale: [0.66, 1.16, 0.06] }), part(GEO.box, glow(PAPER_COLOR), { at: [0, 0, 0.02], scale: [0.56, 1.02, 0.04] }),
    part(GEO.box, fresh, { at: [0.04, 0.3, 0.05], scale: [0.44, 0.16, 0.01] }), ...rows, ...ticks,
  );
  stage.root.add(phone);
  stage.onFrame((pos, time) => {
    const event = eventProgress(pos, BABY_KEY.tasks);
    show(phone, stopPresence(pos, BABY_KEY.tasks) * ramp(event, 0.06, 0.2));
    const landed = ramp(event, MOMENT.assigned - 0.1, MOMENT.assigned);
    fresh.opacity = landed * (0.8 + 0.19 * Math.sin(time * 2.2));
  });
}

const PREP_ROWS = 5;
/** Before the check-up: a sheet by the table gathers what happened since the last check-up, row by row; the last rows are the questions. No AI: nothing is scanned. */
function addPrep(stage: Stage, palette: RoomPalette): void {
  const sheet = facing(AT.prep);
  const rows = Array.from({ length: PREP_ROWS }, (_, index) =>
    part(GEO.box, glow(index < PREP_ROWS - 2 ? GUIDE_COLOR : palette.area), { at: [index < PREP_ROWS - 2 ? -0.08 : 0, 0.56 - index * 0.28, 0.03], scale: [index < PREP_ROWS - 2 ? 0.9 : 1.06, 0.13, 0.01] }));
  sheet.add(part(GEO.box, glow(PAPER_COLOR), { scale: [1.4, 1.75, 0.04] }), ...rows);
  stage.root.add(sheet);
  stage.onFrame((pos) => {
    const event = eventProgress(pos, BABY_KEY.prep);
    show(sheet, stopPresence(pos, BABY_KEY.prep) * ramp(event, 0.06, 0.2));
    rows.forEach((row, index) => { row.visible = event > 0.22 + index * 0.1; });
  });
}

const DONE_CELLS: readonly number[] = [0, 1];
const NEXT_CELL = 6;

/** Month 3: the vaccine card is read with the AI signature; done doses land in the wall calendar and the next one gets a reminder. The calendar stays filled. */
function addVaccine(stage: Stage, palette: RoomPalette): void {
  const card = aiSheet(stage, AT.card, palette, [1.2, 1.0, 0.8]);
  const [blank, done, next] = [new Color(CELL_COLOR), new Color(palette.okay), new Color(palette.lamp)];
  const [stepX, stepY] = [CALENDAR.width / (CALENDAR.columns + 0.4), (CALENDAR.height - 0.4) / (CALENDAR.rows + 0.3)];
  const cells = Array.from({ length: CALENDAR.columns * CALENDAR.rows }, (_, index) => {
    const [column, row] = [index % CALENDAR.columns, Math.floor(index / CALENDAR.columns)];
    const material = glow(CELL_COLOR);
    const cell = part(GEO.box, material, {
      at: onRightWall(CALENDAR.x + (column - (CALENDAR.columns - 1) / 2) * stepX, CALENDAR.y + 0.32 - row * stepY, 0.08),
      scale: [stepX * 0.74, stepY * 0.7, 0.03],
    });
    stage.root.add(cell);
    return { cell, material };
  });
  stage.onFrame((pos, time) => {
    const event = eventProgress(pos, BABY_KEY.vaccine);
    show(card.node, stopPresence(pos, BABY_KEY.vaccine));
    card.play(event, 0.15, MOMENT.read);
    DONE_CELLS.forEach((index, order) => cells[index].material.color.lerpColors(blank, done, ramp(event, MOMENT.read + order * 0.1, MOMENT.read + 0.12 + order * 0.1)));
    const reminded = ramp(event, MOMENT.read + 0.25, MOMENT.read + 0.4);
    cells[NEXT_CELL].material.color.lerpColors(blank, next, reminded);
    cells[NEXT_CELL].cell.scale.z = 0.03 + reminded * 0.04 * (1 + Math.sin(time * 4));
  });
}

/** The small events of the first night and day, of the fever night, of the vaccine day and of the days before the check-up (the growth chart and the check-up itself have their own modules). */
export function addMoments(stage: Stage): void {
  const palette = readRoomPalette();
  [addFeed, addSleep, addHandover, addTasks, addFever, addVaccine, addPrep].forEach((add) => add(stage, palette));
}
