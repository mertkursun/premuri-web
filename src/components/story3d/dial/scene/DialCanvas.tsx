import SceneMount, { type SceneCanvasProps } from "../../scene/SceneMount";
import { DIAL_SPEC } from "./dialSpec";

/** The dial scene; the lazy chunk boundary for three.js and this story's objects. */
export default function DialCanvas(props: SceneCanvasProps) {
  return <SceneMount spec={DIAL_SPEC} {...props} isWarm />;
}
