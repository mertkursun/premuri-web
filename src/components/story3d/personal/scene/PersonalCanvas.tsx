import SceneMount, { type SceneCanvasProps } from "../../scene/SceneMount";
import { RING_SPEC } from "./ringSpec";

/** The thirty-day ring scene; the lazy chunk boundary for three.js and this story's objects. */
export default function PersonalCanvas(props: SceneCanvasProps) {
  return <SceneMount spec={RING_SPEC} {...props} isWarm />;
}
