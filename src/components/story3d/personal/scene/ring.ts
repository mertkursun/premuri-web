import { Color, Group, MeshLambertMaterial, type Mesh, type Object3D } from "three";
import { building } from "../../scene/buildings";
import { GEO, glow, group, part, type Stage } from "../../scene/kit";
import { buildingById } from "../../scene/layout";
import { MEADOW_COLOR } from "../../scene/palette";
import { emergeAmount } from "../../scene/worldState";
import { ramp, stopPresence } from "../../timeline";
import {
  DAY_COUNT, PAGE, PAGE_SIZE, RING_RADIUS, TILE, foldAmount, liftAmount, litAmount, okayAmount, onRing, pageCell, ringTurn, tileAngle, toRing,
} from "../days";
import { PERSONAL_KEY, PERSONAL_STOPS } from "../stops";
import { GROUND_COLOR, PAPER_COLOR, PLAZA_COLOR, TILE_UNLIT_COLOR, readRingPalette } from "./colors";
import { darkness } from "./light";

const FLAT: readonly [number, number, number] = [-Math.PI / 2, 0, 0];
const SOS_DAY = PERSONAL_STOPS[PERSONAL_KEY.sos - 1].day;
/** Lit tiles glow a little by themselves, so the ring still reads at night. */
const TILE_GLOW = 0.28;
/** On the page (at night) the day cells carry their full colour. */
const PAGE_GLOW = 0.6;
const FOLD_STAGGER = 0.018;
const FOLD_SPAN = 0.45;
const FOLD_ARC = 2.4;
const PAGE_YAW = Math.PI / 4;
const NIGHT_MAKEUP = 0.72;
/** Coming out of the house on the map (emergence 0..1): the ground clears over this share, then each tile rises a little after the last. */
const CLEARING = 0.5;
const RISE = { from: 0.24, stagger: 0.016, span: 0.28, depth: 1.1 } as const;

/** How much of what stands on the tiles is there while the ring comes out of (or goes back into) the house on the map. */
export const standing = (): number => ramp(emergeAmount(), 0.45, 0.85);

/** The ring group every stop's props hang on; set by addRing, read by the builders that run after it. */
let ringGroup: Group | null = null;
export const ringOf = (): Group => {
  if (!ringGroup) throw new Error("addRing must run before the ring props");
  return ringGroup;
};

/** Colour of a day's lit tile: the three brand arcs, blended around the ring. */
function arcColor(arcs: readonly Color[], day: number): Color {
  const at = ((day - 1) / (DAY_COUNT - 1)) * (arcs.length - 1);
  const index = Math.min(arcs.length - 2, Math.floor(at));
  return arcs[index].clone().lerp(arcs[index + 1], at - index);
}

/** Night make-up: on the map the house stands in the map's morning whatever the hour of the story, so its own colour fills in. */
function ownMaterials(node: Object3D): MeshLambertMaterial[] {
  const made: MeshLambertMaterial[] = [];
  node.traverse((child) => {
    const mesh = child as Mesh;
    if (!mesh.isMesh || !(mesh.material instanceof MeshLambertMaterial)) return;
    const material = mesh.material.clone();
    material.emissive.copy(material.color);
    material.emissiveIntensity = 0;
    mesh.material = material;
    made.push(material);
  });
  return made;
}

/** The house in the middle is "your" house of the map, built by the map's own builder: nothing changes where the two meet. */
function addHouse(stage: Stage): void {
  const onMapNow = (): number => 1 - ramp(emergeAmount(), 0.3, 0.8);
  const house = building(stage, { ...buildingById("you"), x: 0, z: 0, base: 0 }, { glowAt: (pos) => darkness(pos) * (1 - onMapNow()), hasDoor: true });
  const materials = ownMaterials(house);
  stage.root.add(house);
  stage.onFrame((pos) => {
    const makeup = darkness(pos) * onMapNow() * NIGHT_MAKEUP;
    materials.forEach((material) => { material.emissiveIntensity = makeup; });
    /* Folded away at the closing; back as the story returns into this very house on the map. */
    const scale = Math.max(1 - ramp(foldAmount(pos), 0, 0.3), 1 - ramp(emergeAmount(), 0.3, 0.75));
    house.visible = scale > 0.01;
    house.scale.setScalar(Math.max(0.01, scale));
  });
}

/** The closing page the tiles land on: a white sheet with a title bar and two text lines. */
function addSheet(stage: Stage, ink: string): void {
  const paper = new MeshLambertMaterial({ color: PAPER_COLOR, emissive: PAPER_COLOR, emissiveIntensity: 0.8, flatShading: true });
  const far = -(PAGE_SIZE.depth / 2 - PAGE.margin);
  const left = -(PAGE_SIZE.width / 2 - PAGE.margin);
  const line = (width: number, z: number, height: number) => part(GEO.box, glow(ink), { at: [left + width / 2, 0.08, z], scale: [width, 0.04, height] });
  const sheet = group([
    part(GEO.box, paper, { scale: [PAGE_SIZE.width, 0.12, PAGE_SIZE.depth] }),
    line(PAGE_SIZE.width * 0.48, far + 0.35, 0.44), line(PAGE_SIZE.width * 0.7, far + 1.2, 0.16), line(PAGE_SIZE.width * 0.52, far + 1.7, 0.16),
  ], [0, PAGE.y - PAGE.thickness / 2 - 0.07, 0]);
  sheet.rotation.y = PAGE_YAW;
  stage.root.add(sheet);
  stage.onFrame((pos) => {
    const amount = ramp(foldAmount(pos), 0.02, 0.4) * ramp(emergeAmount(), 0.25, 0.8);
    sheet.visible = amount > 0.01;
    sheet.scale.set(Math.max(0.01, amount), 1, Math.max(0.01, amount));
  });
}

/** The platform: ground, the house in the middle, thirty day tiles on a ring that turns with the scroll, and the page they fold into. */
export function addRing(stage: Stage): void {
  const palette = readRingPalette();
  const arcs = palette.arcs.map((color) => new Color(color));
  const [unlit, alert, okay] = [new Color(TILE_UNLIT_COLOR), new Color(palette.alert), new Color(palette.okay)];
  /* The plaza is the map's own ground where it starts (and where it ends): it takes the story's colour and light as it spreads. */
  const mapGround = new Color(MEADOW_COLOR);
  const grounds = [
    { tone: new Color(GROUND_COLOR), y: -0.03, radius: RING_RADIUS + 3.4, from: 0.1 },
    { tone: new Color(PLAZA_COLOR), y: -0.01, radius: RING_RADIUS - TILE.across / 2 - 0.5, from: 0 },
  ].map((ground) => {
    const material = new MeshLambertMaterial({ color: mapGround, emissive: mapGround, emissiveIntensity: 0, flatShading: true });
    return { ...ground, material, mesh: part(GEO.disc, material, { at: [0, ground.y, 0], turn: [...FLAT] }) };
  });
  stage.root.add(...grounds.map(({ mesh }) => mesh));
  addHouse(stage);
  addSheet(stage, palette.ink);

  const ring = new Group();
  ringGroup = ring;
  stage.root.add(ring);
  const tiles = Array.from({ length: DAY_COUNT }, (_, index) => {
    const day = index + 1;
    const material = new MeshLambertMaterial({ color: TILE_UNLIT_COLOR, flatShading: true });
    const mesh = part(GEO.box, material);
    ring.add(mesh);
    return { day, mesh, material, tone: arcColor(arcs, day), angle: tileAngle(day) };
  });

  stage.onFrame((pos) => {
    const turn = ringTurn(pos);
    ring.rotation.y = turn;
    const fold = foldAmount(pos);
    const sos = stopPresence(pos, PERSONAL_KEY.sos);
    const marked = okayAmount(pos);
    /* Out of the house on the map: the plaza clears outwards from it, then the tiles rise one after another. */
    const emerged = emergeAmount();
    grounds.forEach(({ mesh, material, tone, radius, from }) => {
      const spread = ramp(emerged, from, from + CLEARING);
      mesh.visible = spread > 0.005;
      mesh.scale.setScalar(Math.max(0.005, spread) * radius);
      material.color.lerpColors(mapGround, tone, spread);
      material.emissive.copy(material.color);
      material.emissiveIntensity = darkness(pos) * (1 - spread) * NIGHT_MAKEUP;
    });
    tiles.forEach(({ day, mesh, material, tone, angle }, index) => {
      const amount = litAmount(pos, day);
      const folded = ramp(fold, index * FOLD_STAGGER, index * FOLD_STAGGER + FOLD_SPAN);
      material.color.lerpColors(unlit, tone, amount);
      if (day === SOS_DAY) material.color.lerp(alert, Math.max(sos, amount * 0.55) * (fold > 0 ? 1 - fold : 1));
      if (day === SOS_DAY + 1) material.color.lerp(okay, marked);
      material.emissive.copy(material.color);
      material.emissiveIntensity = (TILE_GLOW + folded * PAGE_GLOW) * amount + (day === SOS_DAY ? sos * 0.6 : 0);

      const [x, y, z] = onRing(angle, RING_RADIUS, TILE.height / 2 + liftAmount(pos, day) * TILE.lift);
      const [tx, ty, tz] = toRing(pageCell(day), turn);
      const risen = ramp(emerged, RISE.from + index * RISE.stagger, RISE.from + index * RISE.stagger + RISE.span);
      mesh.visible = risen > 0.005;
      mesh.position.set(x + (tx - x) * folded, y + (ty - y) * folded + Math.sin(folded * Math.PI) * FOLD_ARC - (1 - risen) * RISE.depth, z + (tz - z) * folded);
      /* Turn to the page's grid by the shortest way (a half turn looks the same), so tiles settle instead of spinning. */
      const spin = (((PAGE_YAW - turn + angle + Math.PI / 2) % Math.PI) + Math.PI) % Math.PI - Math.PI / 2;
      mesh.rotation.y = -angle + spin * folded;
      mesh.scale.set(TILE.across + (PAGE.tile - TILE.across) * folded, TILE.height + (PAGE.thickness - TILE.height) * folded, TILE.along + (PAGE.tileDepth - TILE.along) * folded).multiplyScalar(Math.max(0.005, risen));
    });
  });
}
