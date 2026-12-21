import { useMotionValueEvent, useScroll } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { FLIGHT_MS, destination, fly } from "../hub/flight";
import { useWorld } from "../hub/worldContext";
import { worldProgress } from "../hub/worldFlow";
import { useStoryExit } from "../stories/storyFlow";
import Hero from "./Hero";
import StopPanel from "./StopPanel";
import "./care/care.css";
import { AT, LATE_AT } from "./scene/events";
import { KEY, STOPS } from "./stops";
import { activePanel, eventProgress, toPos } from "./timeline";

const INTRO_PANEL = 0;
/** The appointment phone switches from "recording" to "summary" at the same scroll moment as the scene. */
const isSummaryReady = (pos: number): boolean => eventProgress(pos, KEY.visit) >= AT.visit.summary;
/** The late-dose phone clears its alert when the scene logs the dose. */
const isDoseLogged = (pos: number): boolean => eventProgress(pos, KEY.late) >= LATE_AT.taken;
/** The last panel steps back as the pull-out starts. */
const PANEL_OUT_AT = 0.04;

/**
 * Scroll version of the care story. It has no map of its own: the live map behind the page (WorldStage, shared with the home page hub)
 * is driven from here. The tall sections carry the HTML panels; the last section pulls the camera back out to the hub, and where the
 * hub's own frame is reached the page is the hub again, so the same scroll gesture simply carries on there.
 */
export default function StoryScroll() {
  const track = useRef<HTMLDivElement>(null);
  const tail = useRef<HTMLDivElement>(null);
  /* The care story is on the map itself: nothing fades, the whole tail is the pull-out. */
  const onExit = useStoryExit("care", 0);
  const [active, setActive] = useState(INTRO_PANEL);
  const [hasSummary, setHasSummary] = useState(false);
  const [isLogged, setIsLogged] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const { scrollYProgress } = useScroll({ target: track, offset: ["start start", "end end"] });
  const { scrollYProgress: exit } = useScroll({ target: tail, offset: ["start end", "end end"] });

  /*
   * Coming from the hub, its flight has already brought the camera here. Otherwise: a direct visit opens on the story (the map is
   * still loading), and a history step from the hub (the map is live) flies in.
   */
  const [wasLive] = useState(useWorld().isReady);
  useLayoutEffect(() => {
    if (destination() !== "care") fly(wasLive ? "hub" : "care", "care", wasLive ? FLIGHT_MS.launch : 0);
    worldProgress.set(scrollYProgress.get());
  }, [scrollYProgress, wasLive]);

  useMotionValueEvent(scrollYProgress, "change", (progress) => {
    worldProgress.set(progress);
    const pos = toPos(progress);
    setActive(activePanel(pos));
    setHasSummary(isSummaryReady(pos));
    setIsLogged(isDoseLogged(pos));
  });
  useMotionValueEvent(exit, "change", (progress) => {
    setIsLeaving(progress > PANEL_OUT_AT);
    onExit(progress);
  });

  return (
    <div className="s3d s3d--world s3d--care" id="story">
      <div ref={track} className="s3d__track s3d__track--world">
        <header className="s3d__intro">
          <Hero isOn={active === INTRO_PANEL} isPinned />
        </header>
        {STOPS.map((stop, index) => {
          const isOn = active === index + 1 && !isLeaving;
          return (
            <section key={stop.id} className="s3d__stop" aria-labelledby={`s3d-${stop.id}`}>
              <StopPanel stop={stop} isOn={isOn} isLive={isOn && (stop.id !== "visit" || hasSummary) && (stop.id !== "late" || isLogged)} isNear={Math.abs(active - (index + 1)) <= 1} />
            </section>
          );
        })}
      </div>
      <div ref={tail} className="s3d__tail" aria-hidden="true" />
    </div>
  );
}
