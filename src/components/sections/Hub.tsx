import { ArrowRight, Check } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AREAS, type Area, type AreaId } from "../../config/areas";
import { useIsDesktop, useMedia } from "../../hooks/useMedia";
import OrgLine from "../enterprise/OrgLine";
import HubGate from "../hub/HubGate";
import HubOnward from "../hub/HubOnward";
import HubOverlay from "../hub/HubOverlay";
import { FLIGHT_MS } from "../hub/flight";
import { cameFrom, clearCameFrom, hasLeftMap, seenAreas } from "../hub/session";
import { useChain } from "../hub/useChain";
import { useHubLaunch } from "../hub/useHubLaunch";
import { useHubStage } from "../hub/useHubStage";
import { useScrollGate } from "../hub/useScrollGate";
import { useWorld } from "../hub/worldContext";
import { marks, pathProgress, worldProgress } from "../hub/worldFlow";
import { HUB_HOUSES, HUB_ORDER, mainHouse, nextArea, roofOf, viewOf } from "../hub/world";
import { prewarmStories } from "../stories/loaders";
import StaticMap from "../story3d/StaticMap";
import { SEA_COLOR } from "../story3d/scene/palette";
import { toScreen } from "../story3d/scene/rig";
import SplitText from "../ui/SplitText";
import StoreBadge from "../ui/StoreBadge";
import "./Hub.css";

const ENTRIES: readonly Area[] = HUB_ORDER.map((id) => AREAS.find((area) => area.id === id) as Area);
/** Which area a house opens when clicked: "your" home is the personal story's, although the care story uses it too. */
const HOUSE_LINKS = ENTRIES.flatMap((area) => HUB_HOUSES[area.id].filter((shape) => area.id !== "care" || shape !== mainHouse("personal")).map((shape) => ({ area, shape })));
const PREWARM_AFTER_MS = 400;
/** Id of the first section under the hub: where the arrow and the map's exit lead. */
const REST_ID = "more";

/**
 * The home page's opening: the region map as a hub. Five areas, five homes. On the live map the scroll is the way in: it brings the
 * offered area forward and then flies the camera to its house, where the page becomes that story; each story's end offers the next
 * (a wheel gate on wide pointer screens, see useScrollGate; a card at the hub's foot elsewhere, see HubOnward). The list (buttons)
 * and the houses (a pointer shortcut) open any story directly. The address stays the same.
 */
export default function Hub() {
  const { t } = useTranslation("areas");
  const isReduced = Boolean(useReducedMotion());
  const hub = useRef<HTMLElement>(null);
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
  const { chosen, isEntering, launch } = useHubLaunch();
  const { size, isMoving } = useHubStage(stage, [flat, overlay], { from: from && !isReduced ? from : "hub", to: "hub", duration: from && !isReduced ? FLIGHT_MS.back : 0 });

  useEffect(() => {
    clearCameFrom();
    /* Back on the hub: the next area is offered (after the last story, nothing is); a story left half-way keeps the focus. */
    const target = back ? next ?? from : null;
    if (!target) return undefined;
    const id = window.setTimeout(() => {
      if (document.activeElement === document.body) links.current[target]?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    }, from && !isReduced ? FLIGHT_MS.back : 0);
    return () => window.clearTimeout(id);
  }, [back, from, next, isReduced]);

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

  const isBusy = isMoving || chosen !== null;
  /* What the scroll leads into, while the visitor is on the live map: the area offered next, or the story just left half-way. */
  const isChainOn = useChain(hub, REST_ID, isReduced) && isLive;
  const offer = isChainOn ? next ?? from : null;
  const isWide = useIsDesktop();
  const isFine = useMedia("(hover: hover) and (pointer: fine)");
  /* A wheel gate needs a wheel and the map behind the whole first screen; elsewhere the card at the hub's foot does its job. */
  const usesGate = isWide && isFine;
  const start = useCallback((area: AreaId): boolean => {
    const hasStarted = launch(area);
    if (hasStarted) setActive(null);
    return hasStarted;
  }, [launch]);
  const onPass = useCallback((): boolean => offer !== null && !isMoving && start(offer), [offer, isMoving, start]);
  const gate = useScrollGate(isWide && !isReduced, back !== null, offer && usesGate ? onPass : null);
  /* The card stays where it is once the visitor has seen it, also after they have left the map (it is then a plain shortcut). */
  const [footArea] = useState(() => (hasLeftMap() ? null : ENTRIES.find(({ id }) => id === (next ?? from)) ?? null));
  /* The first scroll gesture brings the offered area forward, as a pointer on it would. */
  const shown = active ?? (offer && usesGate && gate.state !== "rest" ? offer : null);
  const offered = offer ?? next;
  const offerName = offer && usesGate ? t(`items.${offer}.short`) : null;
  const goRest = (): void => {
    gate.open();
    document.getElementById(REST_ID)?.scrollIntoView({ behavior: isReduced ? "auto" : "smooth", block: "start" });
  };
  const goDown = (): void => {
    if (offer && usesGate) return void start(offer);
    goRest();
  };

  /* The live map draws the pointers itself; it is told what to point at. */
  useEffect(() => {
    Object.assign(marks, isBusy ? { active: null, next: null, seen: [] } : { active: shown, next: offered, seen });
    return () => { Object.assign(marks, { active: null, next: null, seen: [] }); };
  }, [isBusy, shown, offered, seen]);

  const view = size ? viewOf("hub", size) : null;
  const place = (point: readonly [number, number, number]) => {
    if (!size || !view) return undefined;
    const [x, y] = toScreen(point, view, size);
    return { left: `${((x / size.width) * 100).toFixed(2)}%`, top: `${((y / size.height) * 100).toFixed(2)}%` };
  };
  return (
    <section ref={hub} className="hub" aria-labelledby="hub-title" data-busy={isBusy} data-landed={Boolean(back?.isLanded)} data-first={back === null} data-world={isLive} data-entering={isEntering} style={{ ["--map-sea" as string]: SEA_COLOR }}>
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
              onClick={() => start(area.id)} onPointerEnter={() => setActive(area.id)} onPointerLeave={() => setActive(null)}
            />
          ))}
        </div>
      </div>
      <div className="hub__cover" aria-hidden="true" />
      <div className="wrap hub__inner">
        <div className="hub__text">
          <p className="eyebrow hub__kicker">{t("hub.kicker")}</p>
          <SplitText as="h1" when="load" id="hub-title" className="hub__title" text={t("hub.title")} />
          <p className="hub__lead">{t(offer ? "hub.leadScroll" : "hub.lead")}</p>
        </div>
        <ul className="hub__list" aria-label={t("hub.listLabel")}>
          {ENTRIES.map((area, index) => {
            const { id, Icon } = area;
            const isSeen = seen.includes(id);
            return (
              <li key={id} data-area={id} style={{ ["--hub-order" as string]: index }}>
                <button
                  ref={(node) => { links.current[id] = node; }} type="button" className="hub__entry" data-on={shown === id} data-seen={isSeen} data-next={offered === id}
                  onClick={() => start(id)} onPointerEnter={() => setActive(id)} onPointerLeave={() => setActive(null)}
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
        <div className="hub__badge"><StoreBadge tone="dark" place="hub" /></div>
        <OrgLine place="hub" />
        {footArea && isLive && !usesGate ? <HubOnward area={footArea} isOn={offer !== null} isReturning={back !== null} onPass={onPass} onOpen={() => start(footArea.id)} /> : null}
      </div>
      <HubGate state={gate.state} beat={gate.beat} label={offerName ? t(back === null && gate.state === "rest" ? "hub.scrollStart" : "hub.scrollOn", { name: offerName }) : null} onGo={goDown} onSkip={goRest} />
    </section>
  );
}
