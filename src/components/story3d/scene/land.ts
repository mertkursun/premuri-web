import { BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedMesh, Mesh, MeshLambertMaterial, Object3D } from "three";
import { GEO, glow, group, lit, part, type Stage } from "./kit";
import { BUILDINGS, FILLERS, WORLD_SIZE } from "./layout";
import { dusk } from "./lights";
import { world } from "./worldState";
import { LAND_COLOR, MEADOW_COLOR, PEAK_COLOR, RAIL_COLOR, RIVER_COLOR, ROAD_COLOR, SAND_COLOR, SEA_COLOR, SLOPE_COLOR, TREE_CROWN_COLOR, TREE_TRUNK_COLOR } from "./palette";
import { isBehindOpeningText, stoneDistance } from "../path/stones";
import { CELL, GRID, PATHS, SEA_LEVEL, coastAt, fromMap, gridHeight, groundY, noise, pathDistance, samplePath, toMap, type PathSpec } from "./terrain";

const HALF = GRID.size / 2;
const SAND_BAND = 0.22;
const PEAK_FROM = 7.2;
const MEADOW_PATCH = 9;
const SEA_DEPTH = 1;

const COLORS = { land: new Color(LAND_COLOR), meadow: new Color(MEADOW_COLOR), sand: new Color(SAND_COLOR), slope: new Color(SLOPE_COLOR), peak: new Color(PEAK_COLOR) };

/** Colour of one facet from its height: sand at the shore, pale lowland with meadow patches, violet slopes, light peaks. */
function facetColor(height: number, x: number, z: number, out: Color): Color {
  if (height < SEA_LEVEL + SAND_BAND) return out.copy(COLORS.sand);
  if (height > PEAK_FROM) return out.copy(COLORS.peak);
  const [u, v] = toMap(x, z);
  const isMeadow = height < 1.4 && noise(Math.floor(u / MEADOW_PATCH) * 31.7 + Math.floor(v / MEADOW_PATCH) * 57.3) > 0.58;
  const climb = Math.min(1, Math.max(0, (height - 0.8) / 5));
  return out.copy(isMeadow ? COLORS.meadow : COLORS.land).lerp(COLORS.slope, climb * climb * (3 - 2 * climb)).multiplyScalar(0.97 + noise(x * 3.1 + z * 7.7) * 0.05);
}

/** The landmass: one flat-shaded mesh over the height grid, coloured per facet. */
function landMesh(): Mesh {
  const cells = GRID.cells;
  const positions = new Float32Array(cells * cells * 18);
  const colors = new Float32Array(cells * cells * 18);
  const tint = new Color();
  let cursor = 0;
  const corner = (ix: number, iz: number): readonly [number, number, number] => [ix * CELL - HALF, gridHeight(ix, iz), iz * CELL - HALF];
  const facet = (a: readonly [number, number, number], b: readonly [number, number, number], c: readonly [number, number, number]) => {
    facetColor((a[1] + b[1] + c[1]) / 3, (a[0] + b[0] + c[0]) / 3, (a[2] + b[2] + c[2]) / 3, tint);
    [a, b, c].forEach((point) => {
      positions.set(point, cursor);
      colors.set([tint.r, tint.g, tint.b], cursor);
      cursor += 3;
    });
  };
  for (let iz = 0; iz < cells; iz += 1) {
    for (let ix = 0; ix < cells; ix += 1) {
      const [a, b, c, d] = [corner(ix, iz), corner(ix + 1, iz), corner(ix, iz + 1), corner(ix + 1, iz + 1)];
      facet(a, c, b);
      facet(b, c, d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true }));
  mesh.frustumCulled = false;
  return mesh;
}

const RIBBON: Record<PathSpec["id"], { color: string; lift: number }> = {
  river: { color: RIVER_COLOR, lift: 0.08 }, road: { color: ROAD_COLOR, lift: 0.14 }, hillRoad: { color: ROAD_COLOR, lift: 0.14 }, rail: { color: RAIL_COLOR, lift: 0.18 },
};

/** A strip that follows a path on the ground: both edges sample the land, so it climbs and dips with it. */
function ribbon(path: PathSpec): Mesh {
  const samples = samplePath(path.points);
  const { color, lift } = RIBBON[path.id];
  const edges = samples.map(([u, v], index) => {
    const [nu, nv] = samples[Math.min(samples.length - 1, index + 1)];
    const [pu, pv] = samples[Math.max(0, index - 1)];
    const length = Math.hypot(nu - pu, nv - pv) || 1;
    const [su, sv] = [(-(nv - pv) / length) * (path.width / 2), ((nu - pu) / length) * (path.width / 2)];
    return [[u + su, v + sv], [u - su, v - sv]].map(([eu, ev]) => {
      const [x, z] = fromMap(eu, ev);
      return [x, Math.max(groundY(x, z), SEA_LEVEL) + lift, z] as const;
    });
  });
  const positions = edges.slice(1).flatMap(([left, right], index) => {
    const [prevLeft, prevRight] = edges[index];
    return [prevLeft, left, prevRight, prevRight, left, right].flat();
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, new MeshLambertMaterial({ color, side: DoubleSide }));
  mesh.frustumCulled = false;
  return mesh;
}

const TREE_COUNT = 460;
const TREE_REACH = 70;
/** Trees keep this far from the stepping stones of the pregnancy path. */
const STONE_ROOM = 1.3;
const TRUNK_HEIGHT = 0.5;
const CROWN_RADIUS = 0.5;
const BLOCKS = [...BUILDINGS, ...FILLERS];
/** Far left of the map is where the opening headline sits on screen: nothing may stand there. */
const isBehindHeadline = (u: number, v: number): boolean => u < -6 && v < -21;

/** Deterministic tree spots on open land: off the water, the paths, the peaks and every building. */
function treeSpots(): (readonly [number, number, number, number])[] {
  const spots: (readonly [number, number, number, number])[] = [];
  for (let seed = 1; spots.length < TREE_COUNT && seed < TREE_COUNT * 8; seed += 1) {
    const u = (noise(seed + 11) - 0.5) * 2 * TREE_REACH;
    const v = -TREE_REACH + noise(seed * 1.7 + 11) * (TREE_REACH + 14);
    const [x, z] = fromMap(u, v);
    const y = groundY(x, z);
    const isClear = !isBehindHeadline(u, v) && v < coastAt(u) - 2.5 && y < 6 && pathDistance(u, v) > 1.8 && stoneDistance(x, z) > STONE_ROOM && !isBehindOpeningText([x, y + TRUNK_HEIGHT + CROWN_RADIUS, z]) && !isBehindOpeningText([x, y, z]) && BLOCKS.every((b) => Math.hypot(b.x - x, b.z - z) > Math.max(b.width, b.depth) * 0.9 + 0.6);
    if (isClear) spots.push([x, y, z, 0.7 + noise(seed * 3.1) * 0.6]);
  }
  return spots;
}

function trees(): InstancedMesh[] {
  const spots = treeSpots();
  const crowns = new InstancedMesh(GEO.blob, lit(TREE_CROWN_COLOR), spots.length);
  const trunks = new InstancedMesh(GEO.post, lit(TREE_TRUNK_COLOR), spots.length);
  const dummy = new Object3D();
  spots.forEach(([x, y, z, size], index) => {
    dummy.position.set(x, y + TRUNK_HEIGHT * size + CROWN_RADIUS * size * 0.8, z);
    dummy.scale.set(CROWN_RADIUS * size, CROWN_RADIUS * size * 1.3, CROWN_RADIUS * size);
    dummy.rotation.set(0, index, 0);
    dummy.updateMatrix();
    crowns.setMatrixAt(index, dummy.matrix);
    dummy.position.set(x, y + (TRUNK_HEIGHT * size) / 2, z);
    dummy.scale.set(0.16, TRUNK_HEIGHT * size, 0.16);
    dummy.updateMatrix();
    trunks.setMatrixAt(index, dummy.matrix);
  });
  crowns.frustumCulled = false;
  trunks.frustumCulled = false;
  return [crowns, trunks];
}

const CLOUDS: readonly (readonly [number, number, number])[] = [[14, 18, -78], [34, 20, -70], [-70, 16, -20], [62, 19, -34], [-40, 17, 22]];
const CLOUD_PUFFS: readonly (readonly [number, number, number])[] = [[0, 0, 2.6], [2.8, 0.3, 2], [-2.6, 0.2, 1.8]];
const CLOUD_DRIFT = { speed: 0.035, range: 12 } as const;

/** Low-poly clouds over the far side; they drift slowly and thin out at dusk. */
function addClouds(stage: Stage): void {
  const material = glow("#ffffff", 0.9);
  const clouds = CLOUDS.map(([x, y, z]) => group(CLOUD_PUFFS.map(([dx, dy, size]) => part(GEO.blob, material, { at: [dx, dy, 0], scale: [size * 1.5, size * 0.7, size] })), [x, y, z]));
  stage.root.add(...clouds);
  stage.onFrame((pos, time) => {
    /* Clouds belong to the story's sky: the bare hub keeps its headline clear of white shapes. */
    material.opacity = 0.9 * (1 - dusk(pos)) * world.story;
    clouds.forEach((cloud, index) => {
      cloud.visible = material.opacity > 0.02;
      const [x, , z] = CLOUDS[index];
      const shift = Math.sin(time * CLOUD_DRIFT.speed + index * 1.9) * CLOUD_DRIFT.range;
      cloud.position.x = x + shift;
      cloud.position.z = z - shift;
    });
  });
}

/** The region: land to the horizon, the sea in front, a river, the roads and the railway between the towns, trees, clouds. */
export function addLand(stage: Stage): void {
  stage.root.add(
    landMesh(),
    part(GEO.box, lit(SEA_COLOR), { at: [0, SEA_LEVEL - SEA_DEPTH / 2, 0], scale: [WORLD_SIZE * 3, SEA_DEPTH, WORLD_SIZE * 3] }),
    ...PATHS.map(ribbon),
    ...trees(),
  );
  addClouds(stage);
}
