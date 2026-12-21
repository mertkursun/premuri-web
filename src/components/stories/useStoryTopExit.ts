import { useEffect } from "react";
import { closeStory } from "../../router/history";

const TOP_EXIT = {
  /** The story counts as at its top within this many pixels. */
  top: 2,
  /** A pause this long between wheel events starts a new gesture (the momentum of the scroll that reached the top is not one). */
  gapMs: 160,
  /** Wheel steps at the top further apart than this do not add up. */
  idleMs: 1200,
  /** How far a wheel gesture that began at the top must go up before the story is left. */
  wheelPx: 140,
  /** The same for a finger pulling the page down from its top. */
  pullPx: 96,
} as const;

/**
 * Scrolling up at the top of a story leads back to the hub, the way scrolling down at its end does. Only a gesture that begins at the
 * top counts: a wheel gesture of its own (not the tail of the scroll that brought the page there), or a finger pulling down. Nothing
 * is held or prevented; the hub's own gate then asks for a fresh gesture before any story is entered again. Off where there is no
 * live map (reduced motion, no WebGL): there the story is a plain page and its scroll leads nowhere.
 */
export function useStoryTopExit(isEnabled: boolean): void {
  useEffect(() => {
    if (!isEnabled) return undefined;
    const wheel = { lastAt: 0, isAtTop: false, sum: 0 };
    const onWheel = (event: WheelEvent): void => {
      const time = performance.now();
      const gap = time - wheel.lastAt;
      wheel.lastAt = time;
      if (gap >= TOP_EXIT.gapMs) {
        const isAtTop = window.scrollY <= TOP_EXIT.top;
        /* Slow wheel steps at the top add up; anything else starts from nothing. */
        if (!isAtTop || !wheel.isAtTop || gap > TOP_EXIT.idleMs) wheel.sum = 0;
        wheel.isAtTop = isAtTop;
      }
      if (event.ctrlKey || event.deltaY >= 0 || !wheel.isAtTop) {
        wheel.isAtTop = false;
        return;
      }
      /* Lines and pages (a wheel in some browsers) are not pixels: one such step is taken as a good part of the way. */
      wheel.sum += event.deltaMode === 0 ? -event.deltaY : TOP_EXIT.wheelPx / 2;
      if (wheel.sum >= TOP_EXIT.wheelPx) closeStory();
    };
    const pull = { startY: 0, isOn: false };
    const onTouchStart = (event: TouchEvent): void => {
      Object.assign(pull, { isOn: event.touches.length === 1 && window.scrollY <= TOP_EXIT.top, startY: event.touches[0]?.clientY ?? 0 });
    };
    const onTouchEnd = (event: TouchEvent): void => {
      const endY = event.changedTouches[0]?.clientY ?? pull.startY;
      if (pull.isOn && window.scrollY <= TOP_EXIT.top && endY - pull.startY >= TOP_EXIT.pullPx) closeStory();
      pull.isOn = false;
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, [isEnabled]);
}
