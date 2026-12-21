import { useEffect, useSyncExternalStore } from "react";
import { closeStory } from "../../router/history";
import { setLeftMap } from "./session";

/**
 * Leaving the map for the sections under it, from wherever the visitor is (no three.js). The request is kept until the hub is on the
 * page: an open story is closed first (an interior one goes back into its house, see storyFlow.ts), then the hub scrolls down.
 */
const exit = { isAsked: false, isLocked: false };
const listeners = new Set<() => void>();
const notify = (): void => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** Asks to leave the map. Ignored during the short flight into a story, which cannot be turned around. */
export function exitMap(): void {
  if (exit.isLocked) return;
  setLeftMap(true);
  exit.isAsked = true;
  closeStory();
  notify();
}
/** The hub is flying into a story: the exit waits until the story is open. */
export function lockExit(isLocked: boolean): void {
  if (exit.isLocked === isLocked) return;
  exit.isLocked = isLocked;
  notify();
}
export const useExitLocked = (): boolean => useSyncExternalStore(subscribe, () => exit.isLocked, () => false);

/** Scrolls to a section and hands it the focus, so the keyboard carries on from there. */
export function goToSection(id: string, isReduced: boolean): void {
  const node = document.getElementById(id);
  if (!node) return;
  node.scrollIntoView({ behavior: isReduced ? "auto" : "smooth", block: "start" });
  if (!node.hasAttribute("tabindex")) node.setAttribute("tabindex", "-1");
  node.focus({ preventScroll: true });
}

/** The hub's side: carries out a pending exit when it mounts (a story has just been closed for it) and any asked while it is up. */
export function useMapExit(target: string, isReduced: boolean, onLeave: () => void): void {
  useEffect(() => {
    const run = (): void => {
      if (!exit.isAsked) return;
      exit.isAsked = false;
      onLeave();
      goToSection(target, isReduced);
    };
    run();
    return subscribe(run);
  }, [target, isReduced, onLeave]);
}
