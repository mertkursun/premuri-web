import type { MotionValue } from "motion/react";
import { Component, Suspense, useEffect, useState, type ComponentType, type ReactNode, type RefObject } from "react";
import type { SceneCanvasProps } from "./scene/SceneMount";

/** Longest the scene waits for an idle moment before loading anyway. */
const IDLE_TIMEOUT_MS = 1200;

interface BoundaryProps { onError: () => void; children: ReactNode }

/** Catches a 3D chunk that fails to download, so the page can switch to the static story instead of going blank. */
class ChunkBoundary extends Component<BoundaryProps, { hasFailed: boolean }> {
  state = { hasFailed: false };

  static getDerivedStateFromError(): { hasFailed: boolean } {
    return { hasFailed: true };
  }

  componentDidCatch(error: unknown): void {
    console.warn("[story3d] 3D chunk unavailable, showing the static story.", error);
    this.props.onError();
  }

  render(): ReactNode {
    return this.state.hasFailed ? null : this.props.children;
  }
}

interface SceneLoaderProps {
  progress: MotionValue<number>;
  isActive: boolean;
  chipLayer: RefObject<HTMLDivElement | null>;
  onError: () => void;
  onReady: () => void;
  /** Lazily loaded scene: three.js and the scene live in their own chunk, requested only after the page (and its text) has painted. */
  Canvas: ComponentType<SceneCanvasProps>;
  /** Ask for the chunk right after the first paint instead of waiting for an idle moment (the home page map: it is the picture). */
  isEager?: boolean;
}

export default function SceneLoader({ progress, isActive, chipLayer, onError, onReady, Canvas, isEager = false }: SceneLoaderProps) {
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    if (isEager) {
      const id = requestAnimationFrame(() => setIsReady(true));
      return () => cancelAnimationFrame(id);
    }
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(() => setIsReady(true), { timeout: IDLE_TIMEOUT_MS });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(() => setIsReady(true), 200);
    return () => window.clearTimeout(id);
  }, [isEager]);
  if (!isReady) return null;
  return (
    <ChunkBoundary onError={onError}>
      <Suspense fallback={null}>
        <Canvas progress={progress} isActive={isActive} chipLayer={chipLayer} onError={onError} onReady={onReady} />
      </Suspense>
    </ChunkBoundary>
  );
}
