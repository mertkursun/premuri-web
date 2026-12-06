import { useEffect } from "react";
import SceneMount, { type SceneCanvasProps } from "../story3d/scene/SceneMount";
import { world } from "../story3d/scene/worldState";
import { WORLD_SPEC } from "./worldSpec";

/** The shared map's WebGL scene; the lazy chunk boundary, so the page paints (with the flat map) before three.js is asked for. */
export default function WorldCanvas(props: SceneCanvasProps) {
  /* Other scenes show their stories whole. */
  useEffect(() => () => { world.story = 1; }, []);
  return <SceneMount spec={WORLD_SPEC} {...props} />;
}
