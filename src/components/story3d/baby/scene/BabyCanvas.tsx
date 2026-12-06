import SceneMount, { type SceneCanvasProps } from "../../scene/SceneMount";
import { ROOM_SPEC } from "./roomSpec";

/** The nursery scene; the lazy chunk boundary for three.js and this story's objects. */
export default function BabyCanvas(props: SceneCanvasProps) {
  return <SceneMount spec={ROOM_SPEC} {...props} isWarm />;
}
