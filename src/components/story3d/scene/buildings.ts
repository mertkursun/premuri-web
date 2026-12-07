import { Color, InstancedMesh, MeshBasicMaterial, Object3D, type Group } from "three";
import { GEO, glow, group, lit, part, type Stage } from "./kit";
import { BUILDINGS, FILLERS, NEIGHBOUR, ROOF_RISE, type BuildingId, type BuildingShape } from "./layout";
import { WINDOW_GLOW, fillerGlow, neighbourGlow } from "./lights";
import { DOOR_COLOR, PHARMACY_SIGN_COLOR, WINDOW_DAY_COLOR, WINDOW_LIT_COLOR } from "./palette";

const WINDOW_SIZE = 0.42;
const WINDOW_SPACING = 0.95;
const WINDOW_DEPTH = 0.06;
const FLOOR_HEIGHT = 1.15;
const FIRST_SILL = 0.95;
const DOOR_WIDTH = 0.5;
const DOOR_HEIGHT = 0.9;
const ROOF_OVERHANG = 0.3;
const FLAT_ROOF_THICKNESS = 0.15;
const SIGN_DEPTH = 0.08;
const HOUSES: readonly BuildingId[] = ["gran", "sibling", "you"];

const DAY = new Color(WINDOW_DAY_COLOR);
const LIT = new Color(WINDOW_LIT_COLOR);

const centred = (count: number, index: number): number => (index - (count - 1) / 2) * WINDOW_SPACING;

/** One instanced mesh of windows on the two faces the camera sees (+z front, +x side). */
function windows(shape: BuildingShape, hasDoor: boolean, material: MeshBasicMaterial): InstancedMesh {
  const rows = Math.max(1, Math.floor((shape.height - 0.3) / FLOOR_HEIGHT));
  const frontCols = Math.max(1, Math.floor(shape.width / WINDOW_SPACING));
  const sideCols = Math.max(1, Math.floor(shape.depth / WINDOW_SPACING));
  const slots: { x: number; y: number; z: number; isSide: boolean }[] = [];
  for (let row = 0; row < rows; row += 1) {
    const y = Math.min(FIRST_SILL + row * FLOOR_HEIGHT, shape.height - 0.45);
    for (let col = 0; col < frontCols; col += 1) {
      const x = centred(frontCols, col);
      if (!(hasDoor && row === 0 && Math.abs(x) < DOOR_WIDTH)) slots.push({ x, y, z: shape.depth / 2, isSide: false });
    }
    for (let col = 0; col < sideCols; col += 1) slots.push({ x: shape.width / 2, y, z: centred(sideCols, col), isSide: true });
  }
  const mesh = new InstancedMesh(GEO.box, material, slots.length);
  const dummy = new Object3D();
  slots.forEach((slot, index) => {
    dummy.position.set(slot.x, slot.y, slot.z);
    dummy.scale.set(slot.isSide ? WINDOW_DEPTH : WINDOW_SIZE, WINDOW_SIZE * 1.15, slot.isSide ? WINDOW_SIZE : WINDOW_DEPTH);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.frustumCulled = false;
  return mesh;
}

function plusSign(shape: BuildingShape, color: string, size: number, y: number): Object3D[] {
  const z = shape.depth / 2 + SIGN_DEPTH / 2;
  const material = glow(color);
  return [
    part(GEO.box, material, { at: [0, y, z], scale: [size, size / 3, SIGN_DEPTH] }),
    part(GEO.box, material, { at: [0, y, z], scale: [size / 3, size, SIGN_DEPTH] }),
  ];
}

interface BuildingOptions { glowAt: (pos: number) => number; hasDoor?: boolean }

/** A low-poly building: box, roof, windows that warm up at night, optional door. */
export function building(stage: Stage, shape: BuildingShape, { glowAt, hasDoor = false }: BuildingOptions): Group {
  const isPyramid = shape.roof === "pyramid";
  const roofHeight = isPyramid ? ROOF_RISE : FLAT_ROOF_THICKNESS;
  const glass = glow(WINDOW_DAY_COLOR);
  const node = group([
    part(GEO.box, lit(shape.wall), { at: [0, shape.height / 2, 0], scale: [shape.width, shape.height, shape.depth] }),
    part(isPyramid ? GEO.pyramid : GEO.box, lit(shape.roofColor), {
      at: [0, shape.height + roofHeight / 2, 0],
      scale: [shape.width + ROOF_OVERHANG, roofHeight, shape.depth + ROOF_OVERHANG],
    }),
    windows(shape, hasDoor, glass),
  ], [shape.x, shape.base, shape.z]);
  stage.onFrame((pos) => glass.color.lerpColors(DAY, LIT, glowAt(pos)));
  if (!hasDoor) return node;

  const frontZ = shape.depth / 2;
  node.add(
    part(GEO.box, glow(DOOR_COLOR), { at: [0, DOOR_HEIGHT / 2, frontZ], scale: [DOOR_WIDTH, DOOR_HEIGHT, 0.04] }),
    part(GEO.box, lit(shape.roofColor), { at: [0, DOOR_HEIGHT / 2, frontZ + 0.04], scale: [DOOR_WIDTH * 0.8, DOOR_HEIGHT * 0.9, 0.05] }),
  );
  return node;
}

/** The five places of the story plus their anonymous neighbours in the three towns. */
export function addBuildings(stage: Stage): void {
  BUILDINGS.forEach((spec) => {
    const node = building(stage, spec, { glowAt: WINDOW_GLOW[spec.id], hasDoor: HOUSES.includes(spec.id) });
    if (spec.id === "pharmacy") node.add(...plusSign(spec, PHARMACY_SIGN_COLOR, 0.7, spec.height + 0.65));
    if (spec.id === "hospital") node.add(...plusSign(spec, stage.palette.thread, 0.9, spec.height - 0.7));
    if (spec.id === "gran") node.add(part(GEO.box, lit(spec.wall), { at: [-0.8, spec.height + 0.6, -0.5], scale: [0.4, 1, 0.4] }));
    stage.root.add(node);
  });
  FILLERS.forEach((shape) => stage.root.add(building(stage, shape, { glowAt: shape === NEIGHBOUR ? neighbourGlow : fillerGlow })));
}
