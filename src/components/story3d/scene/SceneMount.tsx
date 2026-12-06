import type { MotionValue } from "motion/react";
import { useEffect, useRef, type RefObject } from "react";
import { createScene, type SceneHandle, type SceneSpec } from "./engine";
import { warmRenderer, warmScene } from "./warm";

export interface SceneCanvasProps {
  /** Scroll progress (0..1) of the story section. */
  progress: MotionValue<number>;
  /** Render only while the stage is on screen. */
  isActive: boolean;
  chipLayer: RefObject<HTMLDivElement | null>;
  /** WebGL could not start: the page switches to the static story. */
  onError: () => void;
  /** The first frame is on screen: the placeholder can fade out. */
  onReady: () => void;
}

interface SceneMountProps extends SceneCanvasProps {
  spec: SceneSpec;
  /** Draw with the shared interior renderer (kept warm between stories) instead of a renderer of its own. */
  isWarm?: boolean;
}

const IDLE_TIMEOUT_MS = 2500;
const whenIdle = (task: () => void): void => {
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(task, { timeout: IDLE_TIMEOUT_MS });
  else window.setTimeout(task, 600);
};

/** Mounts a WebGL scene from its spec. Purely decorative: no pointer events, no text; the story lives in the HTML panels. */
export default function SceneMount({ spec, progress, isActive, chipLayer, onError, onReady, isWarm = false }: SceneMountProps) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<SceneHandle | null>(null);

  useEffect(() => {
    const box = host.current;
    const layer = chipLayer.current;
    if (!box || !layer) return undefined;
    const binding = { chipLayer: layer, getProgress: () => progress.get(), onReady };
    let made: SceneHandle;
    let canvas: HTMLCanvasElement;
    try {
      canvas = isWarm ? warmRenderer().domElement : Object.assign(document.createElement("canvas"), { className: "s3d__canvas" });
      box.append(canvas);
      made = isWarm ? warmScene(spec) : createScene({ canvas, spec, ...binding });
      if (isWarm) made.attach(binding);
    } catch (error) {
      console.warn("[story3d] WebGL scene could not start, showing the static story.", error);
      onError();
      return undefined;
    }
    scene.current = made;
    return () => {
      scene.current = null;
      canvas.remove();
      /* A warm scene is only taken off the page. Any other stops now and frees its memory once the page is at rest. */
      if (isWarm) return made.detach();
      made.stop();
      whenIdle(() => made.dispose());
      return undefined;
    };
  }, [spec, progress, chipLayer, onError, onReady, isWarm]);

  useEffect(() => {
    const sync = () => scene.current?.setRunning(isActive && !document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [isActive]);

  return <div ref={host} className="s3d__canvasbox" />;
}
