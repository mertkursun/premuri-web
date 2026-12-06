import {
  BoxGeometry, CapsuleGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, TorusGeometry, type BufferGeometry, type Fog, type Material, type Object3D,
} from "three";
import type { Vec3 } from "./layout";
import type { ScenePalette } from "./palette";

/** Small imperative toolkit for the scene: shared low-poly geometry, material helpers and the per-frame registry. */

export type FrameFn = (pos: number, time: number) => void;

export interface Stage {
  root: Group;
  palette: ScenePalette;
  /** Horizon haze: far ground dissolves into the sky colour. The engine sets its range, the daylight its colour. */
  haze: Fog;
  /** Registers a callback that runs every frame with the story position (section units) and the time in seconds. */
  onFrame: (fn: FrameFn) => void;
}

const DISC_SEGMENTS = 20;

/** Every mesh scales one of these, so the GPU holds a handful of buffers. */
export const GEO = {
  box: new BoxGeometry(1, 1, 1),
  /** Square-based pyramid, base 1 x 1, height 1, sides aligned to the world axes. */
  pyramid: new ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4),
  blob: new IcosahedronGeometry(1, 1),
  orb: new IcosahedronGeometry(1, 2),
  disc: new CircleGeometry(1, DISC_SEGMENTS),
  post: new CylinderGeometry(0.5, 0.5, 1, 6),
  /** Thin ring of radius 1 in the XY plane (faces +z, like the disc). */
  ring: new TorusGeometry(1, 0.06, 5, 28),
  body: new CapsuleGeometry(0.15, 0.3, 2, 6),
} as const;

const lambertCache = new Map<string, MeshLambertMaterial>();

/** Lit, flat-shaded material; one instance per colour. */
export function lit(color: string): MeshLambertMaterial {
  const cached = lambertCache.get(color);
  if (cached) return cached;
  const material = new MeshLambertMaterial({ color, flatShading: true });
  lambertCache.set(color, material);
  return material;
}

/** Unlit material (icons, threads, lights): reads the same at any hour. */
export const glow = (color: string, opacity = 1): MeshBasicMaterial =>
  new MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, toneMapped: false, fog: false });

interface PartOptions { at?: Vec3; scale?: number | Vec3; turn?: Vec3 }

export function part(geometry: BufferGeometry, material: Material, { at, scale, turn }: PartOptions = {}): Mesh {
  const mesh = new Mesh(geometry, material);
  if (at) mesh.position.set(...at);
  if (typeof scale === "number") mesh.scale.setScalar(scale);
  else if (scale) mesh.scale.set(...scale);
  if (turn) mesh.rotation.set(...turn);
  return mesh;
}

export function group(children: readonly Object3D[], at?: Vec3): Group {
  const node = new Group();
  if (children.length > 0) node.add(...children);
  if (at) node.position.set(...at);
  return node;
}

/**
 * The cached materials are shared by every scene on the page (the map and the interiors): a scene that ends must leave them alone,
 * or the scenes that live on would have to compile their shaders again in the middle of a camera move.
 */
export const isSharedMaterial = (material: Material): boolean => [...lambertCache.values()].includes(material as MeshLambertMaterial);
