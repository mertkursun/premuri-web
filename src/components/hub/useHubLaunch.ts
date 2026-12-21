import { useCallback, useEffect, useRef, useState } from "react";
import type { AreaId } from "../../config/areas";
import { openStory } from "../../router/history";
import { preloadStory } from "../stories/loaders";
import { FLIGHT_MS, fly } from "./flight";
import { lockExit } from "./mapExit";
import { holdScroll, scrollToTop } from "./scrollLock";
import { setLeftMap } from "./session";
import { useWorld } from "./worldContext";

/** Longest the page is kept still for the flight into a story. */
const ENTER_HOLD_MS = 4000;
/** Share of the launch flight after which an interior story's page takes over (the hub's column has faded by then). */
const OPEN_AT = 0.36;
/** Stories that play on the map itself: the page becomes the story when the camera has landed. */
const ON_MAP: readonly AreaId[] = ["care", "pregnancy"];

interface Launch {
  /** The story being entered, from the moment it is chosen (by a row, a house or the scroll). */
  chosen: AreaId | null;
  /** The live map is there and the flight is under way. */
  isEntering: boolean;
  /** Starts the way into a story; false when one is already being entered. */
  launch: (area: AreaId) => boolean;
}

/**
 * The hub's one way into a story, whoever asks (a row, a house, the scroll): on the live map the camera flies to the area's house
 * (care: to the story's opening shot), then the page becomes the story. Without a live map the story opens at once, as a plain page.
 */
export function useHubLaunch(): Launch {
  const { isLive, isReady } = useWorld();
  const [chosen, setChosen] = useState<AreaId | null>(null);
  const hasEntered = useRef(false);
  /* It starts as soon as the live map is there (on a first visit it may still be loading). */
  const isEntering = chosen !== null && isReady;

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
  /* The flight cannot be turned around: the map's exit waits until the story is open. */
  useEffect(() => {
    lockExit(chosen !== null);
    return () => lockExit(false);
  }, [chosen]);

  const launch = useCallback((area: AreaId): boolean => {
    if (chosen) return false;
    /* Entering a story joins the map again: its end offers the next one. */
    setLeftMap(false);
    if (isLive) setChosen(area);
    else openStory(area);
    return true;
  }, [chosen, isLive]);
  return { chosen, isEntering, launch };
}
