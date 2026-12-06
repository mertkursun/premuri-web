import { useWorld } from "../hub/worldContext";
import StoryScroll from "./StoryScroll";
import StoryStatic from "./StoryStatic";
import "./story3d.css";

/** The care story: scroll-driven on the live map behind the page, or the same stops as a plain page when motion or WebGL is off. */
export default function Story3D() {
  return useWorld().isLive ? <StoryScroll /> : <StoryStatic />;
}
