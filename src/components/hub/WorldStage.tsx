import { motion, transform, useAnimationFrame, useMotionValue, useTransform } from "motion/react";
import { Fragment, lazy, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { AreaId } from "../../config/areas";
import SceneLoader from "../story3d/SceneLoader";
import { CHIPS } from "../story3d/scene/chipSpecs";
import { SEA_COLOR } from "../story3d/scene/palette";
import { HAZE_LINE, isDesktop } from "../story3d/scene/rig";
import { emergence } from "../story3d/scene/worldState";
import { blendSky, toCss, toRgb, type Dawn, type Rgb } from "../story3d/skyRamp";
import { DAWN_COLORS, SKY_COLORS } from "../story3d/stops";
import { holdRange } from "../story3d/timeline";
import SkyLayer from "../ui/SkyLayer";
import { PATH_CHIPS } from "../story3d/path/chips";
import { PREGNANCY_NS } from "../story3d/path/ns";
import { PATH_COUNT } from "../story3d/path/stones";
import { walk } from "../story3d/path/walk";
import { shareOf } from "./flight";
import { mapView } from "./join";
import { HUB_ORDER, viewOf } from "./world";
import { flow, storyShare, worldProgress } from "./worldFlow";
import "../story3d/story3d.css";
import "./world.css";

const DIAL_BLUR_PX = 7;
const loadWorld = () => import("./WorldCanvas");
const WorldCanvas = lazy(loadWorld);
/* On the home page the map is the picture: its code (and three.js) is asked for as this module runs, not after the first paint. */
if (window.location.pathname === "/" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) void loadWorld().catch(() => undefined);
/* Two stops per camera key (except the intro), so the sky only changes while the camera travels. */
const SKY_STOPS = SKY_COLORS.flatMap((_, key) => (key === 0 ? [0] : [...holdRange(key)]));
const SKY_VALUES = SKY_COLORS.flatMap((color, key) => (key === 0 ? [color] : [color, color]));
const skyAt = transform(SKY_STOPS, SKY_VALUES);
const SKY_DAWN: Dawn = { day: toRgb(SKY_COLORS[0]), rose: toRgb(DAWN_COLORS.rose), indigo: toRgb(DAWN_COLORS.indigo) };
/** motion hands a mixed colour back as "rgba(r, g, b, a)" (or the hex it was given, at a stop). */
const parseRgb = (color: string): Rgb => {
  if (color.startsWith("#")) return toRgb(color);
  const [r = 0, g = 0, b = 0] = (color.match(/[\d.]+/g) ?? []).map(Number);
  return [r / 255, g / 255, b / 255];
};
/* The dawn (gradient, sun) belongs to the morning: gone by the time the story's camera settles on the first stop. */
const dawnAt = transform([0, holdRange(1)[0]], [1, 0]);
/* The same on the pregnancy path (in its own story positions). */
const pathDawnAt = transform([0, holdRange(1, PATH_COUNT)[0] * PATH_COUNT], [1, 0]);

interface WorldStageProps {
  /** The open story (the stage stays put behind it), or null on the hub (the stage scrolls away with the page's opening). */
  story: AreaId | null;
  isReady: boolean;
  onReady: () => void;
  onError: () => void;
}

/**
 * The one live map behind the home page and its stories. It is mounted above the page, so going from the hub into a story and
 * back never remounts, reloads or redraws it: only the camera, the light and the story's objects change (see worldSpec.ts).
 * Everything around the canvas that belongs to the map's look (sky, clouds and stars, dawn, labels) lives here for the same reason.
 */
export default function WorldStage({ story, isReady, onReady, onError }: WorldStageProps) {
  const { t } = useTranslation(["story3d", "areas", PREGNANCY_NS]);
  const stage = useRef<HTMLDivElement>(null);
  const chipLayer = useRef<HTMLDivElement>(null);
  const share = useMotionValue(0);
  const walked = useMotionValue(0);
  const [isOnScreen, setIsOnScreen] = useState(true);
  const sky = useTransform(() => toCss(blendSky(SKY_DAWN, parseRgb(skyAt(worldProgress.get())), share.get())));
  const skyProgress = useTransform(() => worldProgress.get() * share.get());
  const dawn = useTransform(() => 1 - Math.max((1 - dawnAt(worldProgress.get())) * share.get(), walked.get()));

  useAnimationFrame(() => {
    const node = stage.current;
    if (!node) return;
    const now = performance.now();
    const amount = storyShare(now);
    share.set(amount);
    walked.set((1 - pathDawnAt(walk.pos)) * walk.share);
    /* On the hub the map is part of the page's opening and leaves with it; in the story it is the backdrop. */
    const lift = story ? 0 : window.scrollY;
    node.style.transform = lift > 0 ? `translate3d(0, ${-lift}px, 0)` : "";
    /* The map rests while it is scrolled away or an interior story covers it. */
    setIsOnScreen(lift < node.clientHeight && flow.cover < 1);
    /* A dial that grows out of its house leaves the map in sight: it softens behind it. */
    const soft = emergence.area === "cycle" ? emergence.amount * DIAL_BLUR_PX : 0;
    node.style.filter = soft > 0.05 ? `blur(${soft.toFixed(2)}px)` : "";
    const size = { width: node.clientWidth, height: node.clientHeight };
    if (size.width === 0) return;
    const careLine = isDesktop(size) ? HAZE_LINE.desktop : HAZE_LINE.phone;
    const hubLine = (shareOf("care", now) > 0 ? viewOf("hub", size) : mapView(size, now)).haze;
    const line = hubLine * (1 - amount) + careLine * amount;
    node.style.setProperty("--s3d-haze", `${(line * 100).toFixed(2)}%`);
  });

  return (
    <div ref={stage} className="world" aria-hidden="true" style={{ ["--world-sea" as string]: SEA_COLOR }}>
      <motion.div className="s3d__sky" style={{ backgroundColor: sky }} />
      <SkyLayer progress={skyProgress} />
      <div className="s3d__scene" data-ready={isReady}>
        <SceneLoader isEager Canvas={WorldCanvas} progress={worldProgress} isActive={isOnScreen} chipLayer={chipLayer} onError={onError} onReady={onReady} />
      </div>
      <motion.div className="s3d__dawn" style={{ opacity: dawn }}><span className="s3d__sun" /></motion.div>
      <div ref={chipLayer} className="s3d__chips">
        {CHIPS.map((chip) => (
          <span key={chip.id} data-chip={chip.id} className={chip.tone ? `s3d__chip s3d__chip--${chip.tone}` : "s3d__chip"}>{t(`chips.${chip.id}`)}</span>
        ))}
        {PATH_CHIPS.map((chip) => (
          <span key={chip.id} data-chip={chip.id} className={`s3d__chip s3d__chip--${chip.tone ?? "lamp"}`}>{t(`${PREGNANCY_NS}:chips.${chip.id.replace("path-", "")}`)}</span>
        ))}
        {HUB_ORDER.map((area) => (
          <Fragment key={area}>
            <span data-chip={`hub-${area}`} data-area={area} className="s3d__chip world__label">{t(`areas:items.${area}.short`)}</span>
            <span data-chip={`hubnext-${area}`} data-area={area} className="s3d__chip world__label">{t("areas:hub.next", { name: t(`areas:items.${area}.short`) })}</span>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
