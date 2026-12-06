import { useMotionValueEvent, useScroll } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FLIGHT_MS, destination, fly } from "../../hub/flight";
import { pathProgress } from "../../hub/worldFlow";
import { useStoryExit } from "../../stories/storyFlow";
import Hero from "../Hero";
import StopPanel from "../StopPanel";
import { activePanel, eventProgress, toPos } from "../timeline";
import { PREGNANCY_NS } from "./ns";
import { PATH_STOPS, PHONE_AT, type PathStop } from "./pathStops";
import { PATH_COUNT } from "./stones";

const INTRO_PANEL = 0;
/** The last panel steps back as the pull-out starts. */
const PANEL_OUT_AT = 0.04;
const isPlaying = (stop: PathStop, index: number, pos: number): boolean => eventProgress(pos, index + 1) >= (PHONE_AT[stop.id] ?? 0);

/**
 * Scroll version of the pregnancy story. Like the care story it has no scene of its own: its forty stones are on the live map behind
 * the page and the map's camera walks them from here. The last section pulls the camera back from the baby home's door to the hub.
 */
export default function PathScroll() {
  const { t } = useTranslation(PREGNANCY_NS);
  const track = useRef<HTMLDivElement>(null);
  const tail = useRef<HTMLDivElement>(null);
  /* The path is on the map itself: nothing fades, the whole tail is the pull-out. */
  const onExit = useStoryExit("pregnancy", 0);
  const [active, setActive] = useState(INTRO_PANEL);
  const [playing, setPlaying] = useState<readonly string[]>([]);
  const [isLeaving, setIsLeaving] = useState(false);
  const { scrollYProgress } = useScroll({ target: track, offset: ["start start", "end end"] });
  const { scrollYProgress: exit } = useScroll({ target: tail, offset: ["start end", "end end"] });

  /* Coming from the hub, its flight is already on the way here; a history step (Forward) flies in all the same. */
  useLayoutEffect(() => {
    if (destination() !== "pregnancy") fly("hub", "pregnancy", FLIGHT_MS.launch);
    pathProgress.set(scrollYProgress.get());
  }, [scrollYProgress]);

  useMotionValueEvent(scrollYProgress, "change", (progress) => {
    pathProgress.set(progress);
    const pos = toPos(progress, PATH_COUNT);
    setActive(activePanel(pos, PATH_COUNT));
    const now = PATH_STOPS.filter((stop, index) => isPlaying(stop, index, pos)).map((stop) => stop.id);
    setPlaying((before) => (before.length === now.length ? before : now));
  });
  useMotionValueEvent(exit, "change", (progress) => {
    setIsLeaving(progress > PANEL_OUT_AT);
    onExit(progress);
  });

  return (
    <div className="s3d s3d--world s3d--path" id="story">
      <div ref={track} className="s3d__track s3d__track--world">
        <header className="s3d__intro" id="pregnancy">
          <Hero isOn={active === INTRO_PANEL} isPinned ns={PREGNANCY_NS} />
        </header>
        {PATH_STOPS.map((stop, index) => {
          const isOn = active === index + 1 && !isLeaving;
          return (
            <section key={stop.id} className="s3d__stop" aria-labelledby={`s3d-${stop.id}`}>
              <StopPanel stop={stop} ns={PREGNANCY_NS} tag={stop.isAi ? t("aiTag") : undefined} isOn={isOn} isLive={isOn && playing.includes(stop.id)} isNear={Math.abs(active - (index + 1)) <= 1} />
            </section>
          );
        })}
      </div>
      <div ref={tail} className="s3d__tail" aria-hidden="true" />
    </div>
  );
}
