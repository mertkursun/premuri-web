import { lazy, Suspense, useEffect } from "react";
import type { AreaId } from "../../config/areas";
import { closeStory } from "../../router/history";
import StoryEnd from "../hub/StoryEnd";
import { useWorld } from "../hub/worldContext";
import Story3D from "../story3d/Story3D";
import { STORY_LOADERS } from "./loaders";
import StoryNext from "./StoryNext";
import { useStoryTopExit } from "./useStoryTopExit";

const PersonalStory = lazy(STORY_LOADERS.personal);
const BabyStory = lazy(STORY_LOADERS.baby);
const DialStory = lazy(STORY_LOADERS.dial);
const PathStory = lazy(STORY_LOADERS.pregnancy);

/** The open story, in place of the hub and the home sections: the page is the story until it ends or is left (Esc, Back, scrolling up at its top, the map's exit in the nav). */
export default function StoryView({ area }: { area: AreaId }) {
  const { isLive } = useWorld();
  useStoryTopExit(isLive);
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") closeStory();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  if (area === "care") {
    return (
      <>
        <Story3D />
        {isLive ? <StoryNext /> : <StoryEnd area="care" />}
      </>
    );
  }
  return (
    <Suspense fallback={null}>
      {area === "personal" ? <PersonalStory /> : area === "baby" ? <BabyStory /> : area === "pregnancy" ? <PathStory /> : <DialStory />}
      {isLive ? <StoryNext /> : null}
    </Suspense>
  );
}
