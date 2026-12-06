import { Fog, Group, OrthographicCamera, Scene, Vector3, WebGLRenderer, type Mesh } from "three";
import { toPos } from "../timeline";
import type { ChipSpec } from "./chipSpecs";
import { GEO, isSharedMaterial, type FrameFn, type Stage } from "./kit";
import { readPalette } from "./palette";
import { toScreen, type Frame, type Size } from "./rig";
import { CAMERA_DIRECTION, CAMERA_DISTANCE } from "./view";

/** Device pixel ratio caps: phones render at most 1.5x, pointer devices 2x. */
const MAX_DPR_TOUCH = 1.5;
const MAX_DPR_POINTER = 2;
/** How quickly the scene catches up with the scroll position (per second); hides touch-scroll jitter. */
const FOLLOW_RATE = 9;
const MAX_FRAME_SECONDS = 0.1;
const CHIP_HIDDEN = 0.02;
/** Labels never leave the screen sideways: they stop this far from the edge. */
const CHIP_EDGE = 6;
/** Labels keep this far from the opening text; one that would touch it drops below its anchor, or hides if that does not help. */
const TEXT_CLEARANCE = 10;
const CHIP_DROP = 46;

interface Box { left: number; right: number; top: number; bottom: number }

const touches = (a: Box, b: Box): boolean => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** What makes one story's scene: its objects, its labels and its camera. The engine (renderer, loop, labels) is shared. */
export interface SceneSpec {
  /** Each adds its objects to the stage and registers its per-frame updates. */
  builders: readonly ((stage: Stage) => void)[];
  chips: readonly ChipSpec[];
  /** Number of stops: scroll progress 0..1 maps to story position 0..stopCount. */
  stopCount: number;
  /** Camera frame at a story position (may include idle sway from `time`). */
  frameAt: (pos: number, size: Size, time: number) => Frame;
  /** Fog range [near, far] in view depth; null for a scene without horizon haze. */
  hazeRange: ((pos: number, frame: Frame, size: Size) => readonly [number, number]) | null;
  /** How much of the story is there (0..1); its labels fade with it. Defaults to all of it. */
  presence?: () => number;
}

export interface SceneOptions {
  canvas: HTMLCanvasElement;
  /** Element whose `[data-chip]` children are pinned to scene points. */
  chipLayer: HTMLElement;
  /** Scroll progress (0..1) of the story. */
  getProgress: () => number;
  /** Called once, after the first frame is on screen. */
  onReady: () => void;
  spec: SceneSpec;
  /** A renderer that outlives the scene (see warm.ts): the scene draws with it and leaves it alive. */
  renderer?: WebGLRenderer;
}

export interface SceneHandle {
  /** Renders only while running (stage on screen and tab visible). */
  setRunning: (isRunning: boolean) => void;
  /** Resolves once the scene is built and its shaders are compiled. */
  whenBuilt: Promise<void>;
  /** Puts a warm scene on the page (its canvas must be in the document), and takes it off again. */
  attach: (binding: Binding) => void;
  detach: () => void;
  /** Ends the scene at once (no more frames); cheap, safe in the middle of a camera move. */
  stop: () => void;
  /** Frees its GPU memory; call after `stop`, when nothing is moving. */
  dispose: () => void;
}

const SHARED = new Set<unknown>(Object.values(GEO));

/** Builds the whole WebGL scene on `canvas` and drives it from scroll. Throws if WebGL cannot start. */
export const makeRenderer = (canvas: HTMLCanvasElement): WebGLRenderer => {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  const isTouch = window.matchMedia("(pointer: coarse)").matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isTouch ? MAX_DPR_TOUCH : MAX_DPR_POINTER));
  return renderer;
};
/** Building a scene is spread over frames: at most this long per frame, so nothing that is moving on the page stalls for it. */
const BUILD_BUDGET_MS = 5;

/** What a scene is bound to while it is on the page: its labels, its scroll and who to tell about its first frame. */
export type Binding = Pick<SceneOptions, "chipLayer" | "getProgress" | "onReady">;

export function createScene({ canvas, spec: sceneSpec, renderer: lent, ...first }: Omit<SceneOptions, keyof Binding> & Partial<Binding>): SceneHandle {
  /* A scene kept warm between stories (see warm.ts) is built unbound and bound each time its story opens. */
  let bound: Binding | null = first.chipLayer && first.getProgress && first.onReady ? { chipLayer: first.chipLayer, getProgress: first.getProgress, onReady: first.onReady } : null;
  const renderer = lent ?? makeRenderer(canvas);

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, CAMERA_DISTANCE * 4);
  const offset = new Vector3(...CAMERA_DIRECTION).normalize().multiplyScalar(CAMERA_DISTANCE);
  camera.position.copy(offset);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);

  const frames: FrameFn[] = [];
  const haze = new Fog("#ffffff", CAMERA_DISTANCE, CAMERA_DISTANCE * 2);
  if (sceneSpec.hazeRange) scene.fog = haze;
  const stage: Stage = { root: new Group(), palette: readPalette(), haze, onFrame: (fn) => frames.push(fn) };
  scene.add(stage.root);

  /* Measured on the first frame, not while the page around the canvas is still being laid out. */
  let chips: { spec: ChipSpec; node: HTMLElement; half: number; height: number }[] | null = null;
  const measureChips = () => sceneSpec.chips.flatMap((spec) => {
    const node = bound?.chipLayer.querySelector<HTMLElement>(`[data-chip="${spec.id}"]`);
    return node ? [{ spec, node, half: node.offsetWidth / 2, height: node.offsetHeight }] : [];
  });
  /* The opening text blocks (headline, badge, legend, scroll cue) are an exclusion zone for labels while they are visible. */
  /* A scene that outlives its page (the home page's world) has its story's text elsewhere in the document, and not always. */
  let story: ParentNode = canvas.closest(".s3d") ?? document;
  const exclusions = (): Box[] => {
    const hero = story.querySelector<HTMLElement>(".s3d__hero");
    if (hero?.dataset.on !== "true") return [];
    const textBlocks = [...story.querySelectorAll<HTMLElement>(".s3d__herotext, .s3d__herofoot")];
    const origin = canvas.getBoundingClientRect();
    return textBlocks.map((block) => {
      const rect = block.getBoundingClientRect();
      return { left: rect.left - origin.left - TEXT_CLEARANCE, right: rect.right - origin.left + TEXT_CLEARANCE, top: rect.top - origin.top - TEXT_CLEARANCE, bottom: rect.bottom - origin.top + TEXT_CLEARANCE };
    });
  };

  const size: Size = { width: 1, height: 1 };
  const resize = () => {
    size.width = canvas.clientWidth || 1;
    size.height = canvas.clientHeight || 1;
    renderer.setSize(size.width, size.height, false);
    camera.left = -size.width / 2;
    camera.right = size.width / 2;
    camera.top = size.height / 2;
    camera.bottom = -size.height / 2;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  let pos = toPos(bound?.getProgress() ?? 0, sceneSpec.stopCount);
  let last = 0;
  let handle = 0;
  let isFirstFrame = true;
  const tick = (now: number) => {
    handle = requestAnimationFrame(tick);
    const delta = Math.min(MAX_FRAME_SECONDS, last === 0 ? 0 : (now - last) / 1000);
    last = now;
    pos += (toPos(bound?.getProgress() ?? 0, sceneSpec.stopCount) - pos) * Math.min(1, delta * FOLLOW_RATE);
    const time = now / 1000;
    const frame = sceneSpec.frameAt(pos, size, time);
    if (sceneSpec.hazeRange) [haze.near, haze.far] = sceneSpec.hazeRange(pos, frame, size);
    camera.position.copy(offset).addScaledVector(right, frame.cx).addScaledVector(up, frame.cy);
    camera.zoom = frame.zoom;
    camera.updateProjectionMatrix();
    frames.forEach((fn) => fn(pos, time));
    renderer.render(scene, camera);
    if (isFirstFrame) {
      isFirstFrame = false;
      bound?.onReady();
    }
    const blocked = exclusions();
    const presence = sceneSpec.presence?.() ?? 1;
    chips ??= measureChips();
    chips.forEach(({ spec, node, half, height }) => {
      const amount = spec.amount(pos) * (spec.isFree ? 1 : presence);
      if (amount < CHIP_HIDDEN) {
        node.style.opacity = "0";
        return;
      }
      const [rawX, rawY] = toScreen(spec.anchor(pos), frame, size);
      const x = Math.min(size.width - half - CHIP_EDGE, Math.max(half + CHIP_EDGE, rawX));
      const boxAt = (bottom: number): Box => ({ left: x - half, right: x + half, top: bottom - height, bottom });
      const isBlocked = (bottom: number): boolean => blocked.some((box) => touches(boxAt(bottom), box));
      const y = isBlocked(rawY) ? rawY + CHIP_DROP : rawY;
      node.style.opacity = isBlocked(y) ? "0" : amount.toFixed(2);
      node.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%) scale(${(0.9 + 0.1 * amount).toFixed(3)})`;
    });
  };

  /* The scene is built a few objects per frame, then its shaders compile off the main thread; only then does it start to draw. */
  const pending = [...sceneSpec.builders];
  let built: () => void = () => undefined;
  const whenBuilt = new Promise<void>((resolve) => { built = resolve; });
  let isBuilt = false;
  let isWanted = false;
  let isDisposed = false;
  let buildHandle = 0;
  const build = () => {
    const startedAt = performance.now();
    while (pending.length > 0 && performance.now() - startedAt < BUILD_BUDGET_MS) pending.shift()?.(stage);
    if (pending.length > 0) {
      buildHandle = requestAnimationFrame(build);
      return;
    }
    void renderer.compileAsync(scene, camera).catch(() => undefined).then(() => {
      if (isDisposed) return;
      isBuilt = true;
      if (isWanted) handle = requestAnimationFrame(tick);
      /* Kept warm: one frame is drawn now, so its buffers and textures are on the GPU before the story ever opens. */
      else if (!bound) renderer.render(scene, camera);
      built();
    });
  };
  buildHandle = requestAnimationFrame(build);

  return {
    setRunning(isRunning) {
      cancelAnimationFrame(handle);
      handle = 0;
      last = 0;
      isWanted = isRunning;
      if (isRunning && isBuilt) handle = requestAnimationFrame(tick);
    },
    whenBuilt,
    attach(binding) {
      bound = binding;
      story = canvas.closest(".s3d") ?? document;
      chips = null;
      isFirstFrame = true;
      pos = toPos(binding.getProgress(), sceneSpec.stopCount);
      resize();
    },
    detach() {
      bound = null;
      isWanted = false;
      cancelAnimationFrame(handle);
      handle = 0;
    },
    stop() {
      isDisposed = true;
      cancelAnimationFrame(handle);
      cancelAnimationFrame(buildHandle);
      observer.disconnect();
    },
    dispose() {
      stage.root.traverse((node) => {
        const mesh = node as Mesh;
        if (!mesh.isMesh) return;
        if (!SHARED.has(mesh.geometry)) mesh.geometry.dispose();
        (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((material) => { if (!isSharedMaterial(material)) material.dispose(); });
      });
      if (!lent) renderer.dispose();
    },
  };
}
