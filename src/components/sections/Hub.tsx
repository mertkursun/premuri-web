import { ArrowRight, Check } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AREAS, type Area, type AreaId } from "../../config/areas";
import { openStory } from "../../router/history";
import HubGate from "../hub/HubGate";
import HubOverlay from "../hub/HubOverlay";
import { FLIGHT_MS, fly } from "../hub/flight";
import { holdScroll, scrollToTop } from "../hub/scrollLock";
import { cameFrom, clearCameFrom, seenAreas } from "../hub/session";
import { useHubStage } from "../hub/useHubStage";
import { useWorld } from "../hub/worldContext";
import { marks, pathProgress, worldProgress } from "../hub/worldFlow";
import { HUB_HOUSES, HUB_ORDER, mainHouse, nextArea, roofOf, viewOf } from "../hub/world";
import { preloadStory, prewarmStories } from "../stories/loaders";
import StaticMap from "../story3d/StaticMap";
import { SEA_COLOR } from "../story3d/scene/palette";
import { toScreen } from "../story3d/scene/rig";
import SplitText from "../ui/SplitText";
import StoreBadge from "../ui/StoreBadge";
import "./Hub.css";

const ENTRIES: readonly Area[] = HUB_ORDER.map((id) => AREAS.find((area) => area.id === id) as Area);
/** Which area a house opens when clicked: "your" home is the personal story's, although the care story uses it too. */
const HOUSE_LINKS = ENTRIES.flatMap((area) => HUB_HOUSES[area.id].filter((shape) => area.id !== "care" || shape !== mainHouse("personal")).map((shape) => ({ area, shape })));
/** Longest the page is kept still for the flight into a story. */
const ENTER_HOLD_MS = 4000;
/** Share of the launch flight after which an interior story's page takes over (the hub's column has faded by then). */
const PREWARM_AFTER_MS = 400;
const OPEN_AT = 0.36;
/** Stories that play on the map itself: the page becomes the story when the camera has landed. */
const ON_MAP: readonly AreaId[] = ["care", "pregnancy"];

/**
 * The home page's opening: the region map as a hub. Five areas, five homes; the list is the way in (buttons), the houses are a pointer
 * shortcut. Choosing one flies the camera to its house on the live map, then the page becomes that story; the address stays the same.
 * Nothing here takes over the scroll.
 */
export default function Hub() {
  const { t } = useTranslation("areas");
  const isReduced = Boolean(useReducedMotion());
  const stage = useRef<HTMLDivElement>(null);
  const flat = useRef<SVGSVGElement>(null);
  const overlay = useRef<SVGSVGElement>(null);
  const links = useRef<Partial<Record<AreaId, HTMLButtonElement | null>>>({});
  /* Coming back from a story: the camera starts at that story's house and pulls out. */
  const [back] = useState(() => cameFrom());
  /* Left mid-story: the camera flies back from that house. Watched to the end: the story's own pull-out has already brought it home. */
  const from = back && !back.isLanded ? back.area : null;
  const [seen] = useState<readonly AreaId[]>(() => seenAreas());
  /* What is offered: after a story watched to its end, the one that follows it; on a fresh page, the first. */
  const next = back ? (back.isLanded ? nextArea(back.area) : null) : seen.length === 0 ? HUB_ORDER[0] : null;
  const [active, setActive] = useState<AreaId | null>(null);
  /* The live map is not this section's: it is mounted above the page and stays through every story (see WorldStage). */
  const { isLive, isReady: isSceneReady } = useWorld();
  /* A story was chosen: it starts as soon as the live map is there (on a first visit it may still be loading). */
  const [chosen, setChosen] = useState<AreaId | null>(null);
  const hasEntered = useRef(false);
  const isEntering = chosen !== null && isSceneReady;
  const { size, isMoving } = useHubStage(stage, [flat, overlay], { from: from && !isReduced ? from : "hub", to: "hub", duration: from && !isReduced ? FLIGHT_MS.back : 0 });

  useEffect(() => {
    clearCameFrom();
    /* Back on the hub: the next area is offered (after the cycle story, nothing is); a story left half-way keeps the focus. */
    const target = back ? next ?? from : null;
    if (!target) return undefined;
    const id = window.setTimeout(() => {
      if (document.activeElement === document.body) links.current[target]?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    }, from && !isReduced ? FLIGHT_MS.back : 0);
    return () => window.clearTimeout(id);
  }, [back, from, next, isReduced]);

  /* Into the story on the same live map: the camera flies to its house (care: to the story's opening shot), then the page becomes the story. */
  useEffect(() => {
    if (!isEntering || chosen === null || hasEntered.current) return;
    hasEntered.current = true;
    const ready = preloadStory(chosen);
    const release = holdScroll(ENTER_HOLD_MS);
    void scrollToTop().then(() => {
      fly("hub", chosen, FLIGHT_MS.launch);
      /* An interior story is mounted a little before the camera lands, so it is ready to come out of its house on arrival. */
      window.setTimeout(() => void ready.catch(() => undefined).then(() => {
        release();
        openStory(chosen);
      }), FLIGHT_MS.launch * (ON_MAP.includes(chosen) ? 1 : OPEN_AT));
    });
  }, [isEntering, chosen]);
  /* While the hub rests, everything a story needs is fetched and warmed, so that opening one builds nothing heavy. */
  useEffect(() => {
    if (!isLive || !isSceneReady) return undefined;
    const id = window.setTimeout(prewarmStories, PREWARM_AFTER_MS);
    return () => window.clearTimeout(id);
  }, [isLive, isSceneReady]);
  /* Back from a story left half-way: once the camera is home, the position of the stories on the map is forgotten. */
  useEffect(() => {
    if (isMoving || chosen !== null) return;
    worldProgress.set(0);
    pathProgress.set(0);
  }, [isMoving, chosen]);

  /* The live map draws the pointers itself; it is told what to point at. */
  const isBusy = isMoving || chosen !== null;
  useEffect(() => {
    Object.assign(marks, isBusy ? { active: null, next: null, seen: [] } : { active, next, seen });
    return () => { Object.assign(marks, { active: null, next: null, seen: [] }); };
  }, [isBusy, active, next, seen]);

  const launch = (area: Area): void => {
    if (chosen) return;
    /* No live map (reduced motion, no WebGL): the story opens at once, as a plain page. */
    if (!isLive) return openStory(area.id);
    setActive(null);
    setChosen(area.id);
  };

  const view = size ? viewOf("hub", size) : null;
  const place = (point: readonly [number, number, number]) => {
    if (!size || !view) return undefined;
    const [x, y] = toScreen(point, view, size);
    return { left: `${((x / size.width) * 100).toFixed(2)}%`, top: `${((y / size.height) * 100).toFixed(2)}%` };
  };
  return (
    <section className="hub" aria-labelledby="hub-title" data-busy={isBusy} data-landed={Boolean(back?.isLanded)} data-first={back === null} data-world={isLive} data-entering={isEntering} style={{ ["--map-sea" as string]: SEA_COLOR }}>
      <div ref={stage} className="hub__stage">
        {/* The flat drawing is the map only where there will be no live one; it is never a stand-in that gets swapped. */}
        {isLive ? null : <div className="hub__flat" aria-hidden="true"><StaticMap ref={flat} stop={null} isBare className="s3dmap--fill" /></div>}
        <div className="hub__dawn" aria-hidden="true" />
        {/* On the live map the rings and labels are part of the scene (hubMarks.ts); the flat map has its own, in its own coordinates. */}
        {isLive ? null : <HubOverlay ref={overlay} active={isBusy ? null : active} seen={isBusy ? [] : seen} next={isBusy ? null : next} />}
        <div className="hub__marks" aria-hidden="true">
          {isLive ? null : ENTRIES.map(({ id }) => (
            <span key={id} data-area={id} className="hub__label" data-on={!isBusy && (active === id || (active === null && next === id))} style={place(roofOf(mainHouse(id)))}>
              {active !== id && next === id ? t("hub.next", { name: t(`items.${id}.short`) }) : t(`items.${id}.short`)}
            </span>
          ))}
          {HOUSE_LINKS.map(({ area, shape }) => (
            <button
              key={`${area.id}:${shape.x}`} type="button" tabIndex={-1} className="hub__house" style={place([shape.x, shape.base + shape.height / 2, shape.z])}
              onClick={() => launch(area)} onPointerEnter={() => setActive(area.id)} onPointerLeave={() => setActive(null)}
            />
          ))}
        </div>
      </div>
      <div className="hub__cover" aria-hidden="true" />
      <div className="wrap hub__inner">
        <div className="hub__text">
          <p className="eyebrow hub__kicker">{t("hub.kicker")}</p>
          <SplitText as="h1" when="load" id="hub-title" className="hub__title" text={t("hub.title")} />
          <p className="hub__lead">{t("hub.lead")}</p>
        </div>
        <ul className="hub__list" aria-label={t("hub.listLabel")}>
          {ENTRIES.map((area, index) => {
            const { id, Icon } = area;
            const isSeen = seen.includes(id);
            return (
              <li key={id} data-area={id} style={{ ["--hub-order" as string]: index }}>
                <button
                  ref={(node) => { links.current[id] = node; }} type="button" className="hub__entry" data-on={active === id} data-seen={isSeen} data-next={next === id}
                  onClick={() => launch(area)} onPointerEnter={() => setActive(id)} onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(id)} onBlur={() => setActive(null)}
                >
                  <span className="hub__icon"><Icon size={19} aria-hidden="true" /></span>
                  <span className="hub__words">
                    <strong>{t(`items.${id}.short`)}</strong>
                    <span>{t(`items.${id}.hook`)}</span>
                  </span>
                  {isSeen ? <span className="hub__check"><Check size={14} aria-hidden="true" /><span className="visually-hidden">{t("hub.seen")}</span></span> : null}
                  <ArrowRight size={18} aria-hidden="true" className="hub__arrow" />
                </button>
              </li>
            );
          })}
        </ul>
        <div className="hub__badge"><StoreBadge tone="dark" /></div>
      </div>
      <HubGate isReturning={back !== null} target="more" />
    </section>
  );
}
