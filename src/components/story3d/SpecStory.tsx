import { useReducedMotion } from "motion/react";
import { useCallback, useState } from "react";
import SpecScroll, { type Overlay } from "./SpecScroll";
import SpecStatic from "./SpecStatic";
import type { SpecStop, StoryConfig } from "./storyConfig";
import { hasWebGL } from "./webgl";
import "./story3d.css";

/** A SceneSpec story: the scroll-driven 3D scene, or the same stops as a plain page when motion or WebGL is off. */
export default function SpecStory<Stop extends SpecStop>({ config, overlay }: { config: StoryConfig<Stop>; overlay?: Overlay }) {
  const isReduced = useReducedMotion();
  const [hasSceneFailed, setHasSceneFailed] = useState(false);
  const onSceneError = useCallback(() => setHasSceneFailed(true), []);
  const isStatic = Boolean(isReduced) || hasSceneFailed || !hasWebGL();
  return isStatic ? <SpecStatic config={config} /> : <SpecScroll config={config} onSceneError={onSceneError} overlay={overlay} />;
}
