import type { WebGLRenderer } from "three";
import { createScene, makeRenderer, type SceneHandle, type SceneSpec } from "./engine";

/**
 * The one renderer (and canvas) every interior scene draws with, and the interior scenes themselves, kept between stories. Creating
 * a WebGL context, building a scene and compiling its shaders are the slow parts of opening a story; they are done once, while
 * the hub is idle, and never again: opening a story moves the canvas into it and lets its scene draw. With the map's own there are
 * never more than two contexts on the page, and only one interior draws at a time.
 */
let warm: WebGLRenderer | null = null;
const scenes = new Map<SceneSpec, SceneHandle>();

export function warmRenderer(): WebGLRenderer {
  if (warm) return warm;
  const canvas = document.createElement("canvas");
  canvas.className = "s3d__canvas";
  warm = makeRenderer(canvas);
  return warm;
}

/** The scene of a spec on the shared renderer: built the first time it is asked for, then kept. */
export function warmScene(spec: SceneSpec): SceneHandle {
  const kept = scenes.get(spec);
  if (kept) return kept;
  const renderer = warmRenderer();
  const made = createScene({ canvas: renderer.domElement, spec, renderer });
  scenes.set(spec, made);
  return made;
}

/** Builds the given scenes one after another (each spreads its own work over frames). */
export async function prewarm(specs: readonly SceneSpec[]): Promise<void> {
  for (const spec of specs) await warmScene(spec).whenBuilt;
}
