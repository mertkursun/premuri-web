import { CatmullRomCurve3, Color, Group, Mesh, MeshLambertMaterial, TubeGeometry, Vector3, type Object3D } from "three";
import { scanLight, textLines } from "../../scene/aiSignature";
import { GEO, glow, group, lit, part, type Stage } from "../../scene/kit";
import { eventProgress, ramp, stopPresence } from "../../timeline";
import { RING_RADIUS, TILE, foldAmount, liftAmount, onRing, tileAngle } from "../days";
import { MOMENT, PERSONAL_KEY, PERSONAL_STOPS, type PersonalStopId } from "../stops";
import { BOX_COLOR, PAPER_COLOR, readRingPalette, type RingPalette } from "./colors";
import { ringOf, standing } from "./ring";

export const HIDDEN = 0.01;
export const dayOf = (id: PersonalStopId): number => PERSONAL_STOPS[PERSONAL_KEY[id] - 1].day;

/** A group sitting on a day's tile: local x points out of the ring (toward the viewer at the front), z runs around it. */
export function onTile(stage: Stage, day: number): Group {
  const anchor = new Group();
  anchor.rotation.y = -tileAngle(day);
  ringOf().add(anchor);
  stage.onFrame((pos) => anchor.position.set(...onRing(tileAngle(day), RING_RADIUS, TILE.height + liftAmount(pos, day) * TILE.lift)));
  return anchor;
}

/** Shows a stop's props while the camera is there, popping them in and out. */
export function present(stage: Stage, node: Object3D, id: PersonalStopId, update: (event: number, time: number) => void): void {
  stage.onFrame((pos, time) => {
    const amount = stopPresence(pos, PERSONAL_KEY[id]) * standing();
    node.visible = amount > HIDDEN;
    if (!node.visible) return;
    node.scale.setScalar(amount);
    update(eventProgress(pos, PERSONAL_KEY[id]), time);
  });
}

function medicineBox(band: string, z: number): Group {
  return group([
    part(GEO.box, lit(BOX_COLOR), { at: [0, 0.48, 0], scale: [0.5, 0.96, 0.78] }),
    part(GEO.box, lit(band), { at: [0, 0.6, 0], scale: [0.52, 0.28, 0.8] }),
  ], [-0.4, 0, z]);
}

/**
 * Day 1, two beats on one tile. First a medicine box: the scan passes and its name, dose and frequency write themselves. Then a second
 * box arrives, the check runs and a warning bar lights between the two.
 */
function addMeds(stage: Stage, palette: RingPalette): void {
  const anchor = onTile(stage, dayOf("meds"));
  const second = medicineBox(palette.arcs[2], -0.5);
  const warn = glow(palette.lamp);
  const bar = part(GEO.box, warn, { at: [-0.4, 1.12, 0], scale: [0.1, 0.1, 0.24] });
  const mark = part(GEO.orb, warn, { at: [-0.4, 1.45, 0], scale: 0.16 });
  const scene = group([medicineBox(palette.arcs[0], 0.5), second, bar, mark]);
  anchor.add(scene);
  const scan = scanLight(scene, palette.ai);
  const read = textLines(scene, PAPER_COLOR, [1.1, 0.7, 0.9], 0.3);
  const caution = textLines(scene, palette.lamp, [1.2, 0.8], 0.4);
  present(stage, scene, "meds", (event, time) => {
    const isSecondBeat = event >= MOMENT.second;
    const arrived = ramp(event, MOMENT.second, MOMENT.second + 0.1);
    second.position.y = (1 - arrived) * 1.6;
    second.visible = arrived > HIDDEN;
    if (isSecondBeat) scan(event, MOMENT.second + 0.08, MOMENT.warning);
    else scan(event, 0.06, 0.26);
    /* What was read from the first box makes room for the warning's lines. */
    read(ramp(event, 0.2, 0.42) * (1 - ramp(event, MOMENT.warning - 0.12, MOMENT.warning - 0.02)));
    const warned = ramp(event, MOMENT.warning - 0.04, MOMENT.warning + 0.08);
    bar.visible = mark.visible = warned > HIDDEN;
    mark.scale.setScalar(0.16 * warned * (1 + 0.18 * Math.sin(time * 5)));
    caution(ramp(event, MOMENT.warning, 0.92));
  });
}

const PACK_DAYS = 7;
const DAYS_LEFT = 2;
const PILL_STEP = 0.23;
const PILL_SIZE = 0.12;

/** Day 5: a week's pills stand in front of the box and run down to two; those two turn to the alert colour. */
function addStock(stage: Stage, palette: RingPalette): void {
  const anchor = onTile(stage, dayOf("stock"));
  /* Its own material: `lit` shares one per colour, and this one changes colour. */
  const warn = new MeshLambertMaterial({ color: palette.arcs[0], flatShading: true });
  const [from, to] = [new Color(palette.arcs[0]), new Color(palette.alert)];
  const pills = Array.from({ length: PACK_DAYS }, (_, index) =>
    part(GEO.orb, index < DAYS_LEFT ? warn : lit(palette.arcs[0]), { at: [0.45, PILL_SIZE, (index - (PACK_DAYS - 1) / 2) * PILL_STEP], scale: PILL_SIZE }));
  const scene = group([medicineBox(palette.arcs[0], 0), ...pills]);
  anchor.add(scene);
  present(stage, scene, "stock", (event, time) => {
    pills.forEach((pill, index) => {
      /* The last pills go first, one after another, until two days are left. */
      const gone = index < DAYS_LEFT ? 0 : ramp(event, 0.12 + (PACK_DAYS - 1 - index) * 0.08, 0.2 + (PACK_DAYS - 1 - index) * 0.08);
      pill.visible = gone < 1 - HIDDEN;
      pill.scale.setScalar(PILL_SIZE * (1 - gone));
    });
    const low = ramp(event, MOMENT.runLow, MOMENT.runLow + 0.1);
    warn.color.lerpColors(from, to, low);
    pills.slice(0, DAYS_LEFT).forEach((pill) => pill.position.setY(PILL_SIZE + low * 0.06 * Math.abs(Math.sin(time * 4))));
  });
}

const BAR_HEIGHTS: readonly number[] = [1.05, 1.5, 1.2, 1.7, 1.3, 1.2];
const LINE_SEGMENTS = 40;

/** Day 9: the last six days' readings stand as bars on their tiles; a line grows along the ring over them. They stay as history. */
function addVitals(stage: Stage, palette: RingPalette): void {
  const last = dayOf("vitals");
  const bars = BAR_HEIGHTS.map((height, index) => {
    const anchor = onTile(stage, last - (BAR_HEIGHTS.length - 1) + index);
    const bar = part(GEO.box, lit(palette.arcs[0]), { scale: [0.5, 1, 0.5] });
    anchor.add(bar);
    return { bar, height };
  });
  const tops = BAR_HEIGHTS.map((height, index) => new Vector3(...onRing(tileAngle(last - (BAR_HEIGHTS.length - 1) + index), RING_RADIUS, TILE.height + height + 0.25)));
  const geometry = new TubeGeometry(new CatmullRomCurve3(tops), LINE_SEGMENTS, 0.07, 5);
  const total = geometry.index?.count ?? 0;
  const trend = new Mesh(geometry, glow(palette.arcs[2]));
  ringOf().add(trend);
  stage.onFrame((pos) => {
    const arrival = ramp(pos, PERSONAL_KEY.vitals - 0.75, PERSONAL_KEY.vitals - 0.5);
    const event = eventProgress(pos, PERSONAL_KEY.vitals);
    const gone = (1 - ramp(foldAmount(pos), 0, 0.25)) * standing();
    bars.forEach(({ bar, height }, index) => {
      const grown = ramp(arrival * 0.4 + event * 0.9, index * 0.08, index * 0.08 + 0.3) * gone;
      bar.visible = grown > HIDDEN;
      bar.scale.y = Math.max(HIDDEN, height * grown);
      bar.position.y = (height * grown) / 2;
    });
    const drawn = ramp(event, 0.3, 0.85) * gone;
    trend.visible = drawn > HIDDEN;
    geometry.setDrawRange(0, Math.floor((total * drawn) / 6) * 6);
  });
}

/** Day 14: a lab sheet lands on the tile; the scan passes and a short summary writes itself on it. */
function addLab(stage: Stage, palette: RingPalette): void {
  const anchor = onTile(stage, dayOf("lab"));
  const paper = group([part(GEO.box, lit(PAPER_COLOR), { scale: [1.5, 0.05, 1.15] })]);
  const scene = group([paper]);
  anchor.add(scene);
  const scan = scanLight(scene, palette.ai);
  const write = textLines(paper, palette.ai, [1.0, 0.75, 0.85], -0.2, 0.05);
  present(stage, scene, "lab", (event) => {
    const landed = ramp(event, 0, 0.28);
    paper.position.y = 0.04 + (1 - landed) * 2.4;
    paper.rotation.z = (1 - landed) * 0.5;
    scan(event, 0.3, 0.58);
    write(ramp(event, 0.5, 0.88));
  });
}

const WAVE: readonly number[] = [0.35, 0.8, 0.5, 1.1, 0.65, 0.95, 0.4, 0.75, 0.3];

/** Day 24: the visit's recording flows onto the tile as a waveform; the scan passes and three summary lines form in front of it. */
function addVisit(stage: Stage, palette: RingPalette): void {
  const anchor = onTile(stage, dayOf("visit"));
  const step = (TILE.along - 0.4) / (WAVE.length - 1);
  const wave = WAVE.map((height, index) => ({ height, bar: part(GEO.box, lit(palette.arcs[0]), { at: [-0.45, 0, TILE.along / 2 - 0.2 - index * step], scale: [0.12, 1, 0.1] }) }));
  const scene = group(wave.map(({ bar }) => bar));
  anchor.add(scene);
  const scan = scanLight(scene, palette.ai);
  const write = textLines(scene, PAPER_COLOR, [1.1, 0.8, 0.95], 0.3);
  present(stage, scene, "visit", (event, time) => {
    const still = ramp(event, MOMENT.summary - 0.1, MOMENT.summary);
    wave.forEach(({ bar, height }, index) => {
      const flowed = ramp(event, index * 0.045, index * 0.045 + 0.12);
      const level = height * flowed * (1 + (1 - still) * 0.22 * Math.sin(time * 7 + index * 1.3));
      bar.visible = flowed > HIDDEN;
      bar.scale.y = Math.max(HIDDEN, level);
      bar.position.y = level / 2;
    });
    scan(event, MOMENT.summary - 0.15, MOMENT.summary + 0.12);
    write(ramp(event, MOMENT.summary, 0.92));
  });
}

/** The little scenes that appear on the tiles of the day stops (the SOS has its own module). */
export function addProps(stage: Stage): void {
  const palette = readRingPalette();
  [addMeds, addStock, addVitals, addLab, addVisit].forEach((add) => add(stage, palette));
}

