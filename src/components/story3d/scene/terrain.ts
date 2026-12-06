/**
 * The region's land as pure maths (no three.js), shared by the WebGL mesh and the static SVG map.
 * Map coordinates: `u` runs to the right of the screen, `v` towards the viewer; world x/z are those axes turned 45 degrees.
 * The geography is invented: no real coastline, no real places.
 */

export type MapPoint = readonly [number, number];

export const fromMap = (u: number, v: number): readonly [number, number] => [(u + v) * Math.SQRT1_2, (v - u) * Math.SQRT1_2];
export const toMap = (x: number, z: number): MapPoint => [(x - z) * Math.SQRT1_2, (x + z) * Math.SQRT1_2];

export const SEA_LEVEL = -0.35;
const SEA_BED = -1.3;
const SHORE_WIDTH = 3;
export const PLATEAU_HEIGHT = 2.4;
const PLATEAU = { flat: 8, foot: 15 } as const;
/** Inside this radius of a town the land is level, so buildings stand straight. */
const TOWN_FLAT = { inner: 9, outer: 15 } as const;

/** Town centres: the mother's coastal town, your city, the sibling's hill town. */
export const TOWNS = { coast: [-19, 8], city: [21, -4], hill: [3, -25] } as const satisfies Record<string, MapPoint>;

interface Bump { u: number; v: number; radius: number; height: number }
/** Far range first, then the lone hills between the towns. */
export const BUMPS: readonly Bump[] = [
  { u: -34, v: -50, radius: 12, height: 9 }, { u: -12, v: -54, radius: 14, height: 11 }, { u: 14, v: -52, radius: 12, height: 8.5 },
  { u: 34, v: -46, radius: 11, height: 7 }, { u: -52, v: -30, radius: 12, height: 7 }, { u: 50, v: -26, radius: 10, height: 6 },
  { u: 12, v: -41, radius: 7, height: 5 }, { u: -31, v: -15, radius: 7, height: 4 }, { u: 37, v: -24, radius: 7, height: 3.6 },
  { u: -40, v: -4, radius: 8, height: 3.2 }, { u: 40, v: 4, radius: 7, height: 2.6 },
];

const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
const distance = (u: number, v: number, [cu, cv]: MapPoint): number => Math.hypot(u - cu, v - cv);

/** The shore: sea lies where `v` is larger than this. */
export const coastAt = (u: number): number => 17 + 2 * Math.sin(u * 0.11 + 1) + Math.sin(u * 0.23);

/** Deterministic pseudo-random number in 0..1 (the land must look the same on every load). */
export const noise = (seed: number): number => {
  const value = Math.sin(seed * 127.1) * 43758.5453;
  return value - Math.floor(value);
};

/** Analytic height of the land at a map point. */
export function heightAt(u: number, v: number): number {
  const level = Math.min(...[TOWNS.coast, TOWNS.city, TOWNS.hill].map((town) => smooth((distance(u, v, town) - TOWN_FLAT.inner) / (TOWN_FLAT.outer - TOWN_FLAT.inner))));
  const hills = BUMPS.reduce((sum, bump) => sum + bump.height * Math.exp(-(((u - bump.u) ** 2 + (v - bump.v) ** 2) / bump.radius ** 2)), 0);
  const plateau = PLATEAU_HEIGHT * smooth((PLATEAU.foot - distance(u, v, TOWNS.hill)) / (PLATEAU.foot - PLATEAU.flat));
  const land = hills * level + plateau;
  return SEA_BED + (land - SEA_BED) * smooth((coastAt(u) - v) / SHORE_WIDTH);
}

/** The mesh grid: heights are sampled here once, and `groundY` reads the mesh surface exactly. */
export const GRID = { size: 320, cells: 128 } as const;
export const CELL = GRID.size / GRID.cells;
const HALF = GRID.size / 2;
const ROW = GRID.cells + 1;
const JITTER = 0.5;

const HEIGHTS: Float32Array = (() => {
  const heights = new Float32Array(ROW * ROW);
  for (let iz = 0; iz < ROW; iz += 1) {
    for (let ix = 0; ix < ROW; ix += 1) {
      const [u, v] = toMap(ix * CELL - HALF, iz * CELL - HALF);
      const base = heightAt(u, v);
      /* Facets only on open land: towns and the shore stay clean. */
      const rough = base > 0.3 ? (noise(ix * 13.7 + iz * 71.3) - 0.5) * JITTER * Math.min(1, base) : 0;
      heights[iz * ROW + ix] = base + rough;
    }
  }
  return heights;
})();

export const gridHeight = (ix: number, iz: number): number => HEIGHTS[Math.min(ROW - 1, Math.max(0, iz)) * ROW + Math.min(ROW - 1, Math.max(0, ix))];

/** Height of the mesh surface at a world point (each cell is two triangles split along the same diagonal as the mesh). */
export function groundY(x: number, z: number): number {
  const gx = (x + HALF) / CELL;
  const gz = (z + HALF) / CELL;
  const ix = Math.min(GRID.cells - 1, Math.max(0, Math.floor(gx)));
  const iz = Math.min(GRID.cells - 1, Math.max(0, Math.floor(gz)));
  const [fx, fz] = [gx - ix, gz - iz];
  const [a, b, c, d] = [gridHeight(ix, iz), gridHeight(ix + 1, iz), gridHeight(ix, iz + 1), gridHeight(ix + 1, iz + 1)];
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}

export interface PathSpec { id: "river" | "road" | "hillRoad" | "rail"; points: readonly MapPoint[]; width: number }

/** Lines drawn on the land: a river from the range to the sea, the road between the towns, the climb to the hill town, the coastal railway. */
export const PATHS: readonly PathSpec[] = [
  { id: "river", width: 2.2, points: [[-20, -52], [-17, -36], [-13, -22], [-7, -9], [-1, 2], [1, 10], [0, 20]] },
  { id: "road", width: 1.1, points: [[-19, 10.6], [-9, 6.5], [0, 3.5], [9, 0], [21, -1.5]] },
  { id: "hillRoad", width: 0.9, points: [[9, 0], [10, -9], [7, -17], [3, -22.4]] },
  { id: "rail", width: 0.7, points: [[-70, 9], [-40, 11.5], [-19, 12.4], [-5, 11], [9, 5], [21, 1.6], [40, -3], [70, -8]] },
];

const SAMPLE_STEP = 0.7;

/** A path resampled at short, even steps (map points), so ribbons hug the ground. */
export function samplePath(points: readonly MapPoint[]): MapPoint[] {
  return points.slice(1).flatMap(([u, v], index) => {
    const [fromU, fromV] = points[index];
    const steps = Math.max(1, Math.ceil(Math.hypot(u - fromU, v - fromV) / SAMPLE_STEP));
    return Array.from({ length: steps }, (_, step): MapPoint => [fromU + ((u - fromU) * step) / steps, fromV + ((v - fromV) * step) / steps]);
  }).concat([points[points.length - 1]]);
}

/** Distance from a map point to the nearest path (for keeping trees off roads and water). */
export const pathDistance = (u: number, v: number): number =>
  PATHS.reduce((nearest, path) => path.points.slice(1).reduce((best, [bu, bv], index) => {
    const [au, av] = path.points[index];
    const t = Math.min(1, Math.max(0, ((u - au) * (bu - au) + (v - av) * (bv - av)) / ((bu - au) ** 2 + (bv - av) ** 2)));
    return Math.min(best, Math.hypot(u - (au + (bu - au) * t), v - (av + (bv - av) * t)));
  }, nearest), Infinity);
