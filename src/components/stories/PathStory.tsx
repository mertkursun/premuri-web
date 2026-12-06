import enCycle from "../../i18n/locales/en/storyCycle.json";
import trCycle from "../../i18n/locales/tr/storyCycle.json";
import { registerStoryNs } from "../../i18n/storyNs";
import StoryEnd from "../hub/StoryEnd";
import { useWorld } from "../hub/worldContext";
import { DIAL_NS } from "../story3d/dial/stops";
import PathScroll from "../story3d/path/PathScroll";
import PathStatic from "../story3d/path/PathStatic";
import "../story3d/personal/personal.css";
import "../story3d/path/path.css";

/* The phone screens of this story keep their strings in the cycle namespace (`screen.*`). */
registerStoryNs(DIAL_NS, { tr: trCycle, en: enCycle });

/** The pregnancy story, "forty stones": scroll-driven on the live map, or the same stops as a plain page when motion or WebGL is off. */
export default function PathStory() {
  const { isLive } = useWorld();
  if (isLive) return <PathScroll />;
  return (
    <>
      <PathStatic />
      <StoryEnd area="pregnancy" />
    </>
  );
}
