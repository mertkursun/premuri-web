import { motion, useInView, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import SkyLayer from "../ui/SkyLayer";
import Hero from "./Hero";
import SceneLoader from "./SceneLoader";
import StopPanel from "./StopPanel";
import type { SpecStop, StoryConfig } from "./storyConfig";
import { activePanel, eventProgress, holdRange, toPos } from "./timeline";

const INTRO_PANEL = 0;
/** Long enough for the flight and the story's coming out of its house to be over. */
const FILL_AFTER_MS = 2400;

/** The story lies over the home page's live map and comes out of a house on it (see InteriorStory.tsx). */
export interface Overlay {
  /** Scroll through the last section (0..1), which puts the story back into its house and pulls the camera out. */
  onExit: (progress: number) => void;
  /** The scene's first frame is drawn. */
  onReady: () => void;
}

interface SpecScrollProps<Stop extends SpecStop> {
  config: StoryConfig<Stop>;
  onSceneError: () => void;
  overlay?: Overlay;
}

/** Scroll version of a SceneSpec story: the sticky WebGL scene behind tall sections whose HTML panels stick to the bottom edge. */
export default function SpecScroll<Stop extends SpecStop>({ config, onSceneError, overlay }: SpecScrollProps<Stop>) {
  const { ns, stops, sky: skyColors, chips, Canvas, Placeholder, phoneMoment, neverLive, endings = [] } = config;
  const anchors: Partial<Record<string, string>> = config.anchors ?? {};
  const links: Partial<Record<string, string>> = config.links ?? {};
  const anchorOf = (stop: Stop): string | undefined => anchors[stop.id];
  const count = stops.length;
  const { t } = useTranslation(ns);
  const ref = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const chipLayer = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(INTRO_PANEL);
  const [reached, setReached] = useState<readonly string[]>([]);
  const [isSceneReady, setIsSceneReady] = useState(false);
  const onOverlayReady = overlay?.onReady;
  const sceneBox = useRef<HTMLDivElement>(null);
  const onSceneReady = useCallback(() => {
    /* Over the live map the first frame arrives in the middle of a camera move: nothing is re-rendered for it. */
    if (!onOverlayReady) return setIsSceneReady(true);
    if (sceneBox.current) sceneBox.current.dataset.ready = "true";
    onOverlayReady();
  }, [onOverlayReady]);
  /* Over the live map the stops' panels (text, phone screens) are filled in once the story has come out of its house, in a
     transition React may spread over frames; until then the sections are only their height. */
  const [isFilled, setIsFilled] = useState(!overlay);
  useEffect(() => {
    if (isFilled) return undefined;
    /* Sooner if the visitor is already scrolling into the first stop. */
    if (active !== INTRO_PANEL) return startTransition(() => setIsFilled(true));
    const id = window.setTimeout(() => startTransition(() => setIsFilled(true)), FILL_AFTER_MS);
    return () => window.clearTimeout(id);
  }, [isFilled, active]);
  const track = useRef<HTMLDivElement>(null);
  const tail = useRef<HTMLDivElement>(null);
  /* The track is as tall as the story (the tail is not part of it), so the progress is the story's alone. */
  const { scrollYProgress } = useScroll({ target: track, offset: ["start start", "end end"] });
  const { scrollYProgress: exit } = useScroll({ target: tail, offset: ["start end", "end end"] });
  const [isLeaving, setIsLeaving] = useState(false);
  useMotionValueEvent(exit, "change", (progress) => {
    if (!overlay) return;
    setIsLeaving(progress > 0.02);
    overlay.onExit(progress);
  });
  const [skyStops, skyValues] = useMemo(() => [
    skyColors.flatMap((_, key) => (key === 0 ? [0] : [...holdRange(key, count)])),
    skyColors.flatMap((color, key) => (key === 0 ? [color] : [color, color])),
  ], [skyColors, count]);
  const sky = useTransform(scrollYProgress, skyStops, skyValues);
  /* At the closing the bottom of the stage sinks into the night colour of the section below. */
  const dusk = useTransform(scrollYProgress, [holdRange(count - 1, count)[1], holdRange(count, count)[0]], [0, 1]);
  const isStageInView = useInView(stage);
  useMotionValueEvent(scrollYProgress, "change", (progress) => {
    const pos = toPos(progress, count);
    setActive(activePanel(pos, count));
    const next = stops.filter((stop, index) => {
      const moment = phoneMoment[stop.id as Stop["id"]];
      return moment !== undefined && eventProgress(pos, index + 1) >= moment;
    }).map((stop) => stop.id);
    setReached((current) => (current.join() === next.join() ? current : next));
  });
  const isLive = (stop: Stop, isOn: boolean): boolean =>
    isOn && !neverLive.includes(stop.id) && (phoneMoment[stop.id as Stop["id"]] === undefined || reached.includes(stop.id));

  return (
    <div ref={ref} className={`s3d ${config.className}`} id="story">
      <div ref={stage} className="s3d__stage" aria-hidden="true">
        <motion.div className="s3d__sky" style={{ backgroundColor: sky }} />
        <SkyLayer progress={scrollYProgress} />
        {overlay ? null : <Placeholder stage={stage} isHidden={isSceneReady} />}
        <div ref={sceneBox} className="s3d__scene" data-ready={isSceneReady}>
          <SceneLoader isEager={Boolean(overlay)} Canvas={Canvas} progress={scrollYProgress} isActive={isStageInView} chipLayer={chipLayer} onError={onSceneError} onReady={onSceneReady} />
        </div>
        <motion.div className="s3d__sink s3d__sink--dusk" style={{ ["--dusk" as string]: dusk }} />
        <div ref={chipLayer} className="s3d__chips">
          {chips.map((chip) => (
            <span key={chip.id} data-chip={chip.id} className={chip.tone ? `s3d__chip s3d__chip--${chip.tone}` : "s3d__chip"}>{t(`chips.${chip.id}`)}</span>
          ))}
        </div>
      </div>
      <div ref={track} className="s3d__track">
        <header className="s3d__intro" id={config.introAnchor}>
          <Hero isOn={active === INTRO_PANEL} isPinned ns={ns} />
        </header>
        {stops.map((stop, index) => (
          <section key={stop.id} className={anchorOf(stop) ? "s3d__stop s3d__stop--anchored" : "s3d__stop"} aria-labelledby={`s3d-${stop.id}`}>
            {anchorOf(stop) ? <span id={anchorOf(stop)} className="s3d__anchor" /> : null}
            {isFilled ? <StopPanel stop={stop} ns={ns} tag={stop.isAi ? t("aiTag") : undefined} isOn={active === index + 1 && !isLeaving} isLive={isLive(stop, active === index + 1)} isEnding={endings.includes(stop.id)} link={links[stop.id]} isNear={Math.abs(active - (index + 1)) <= 1} /> : null}
          </section>
        ))}
      </div>
      {overlay ? <div ref={tail} className="s3d__tail" aria-hidden="true" /> : null}
    </div>
  );
}
