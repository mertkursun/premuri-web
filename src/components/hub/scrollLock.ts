const SCROLL_KEYS: readonly string[] = [" ", "PageDown", "PageUp", "End", "Home", "ArrowDown", "ArrowUp"];
const EVENTS = ["wheel", "touchmove", "keydown"] as const;

/**
 * Keeps the page where it is for a moment (a camera flight that the scroll position must not disturb) without hiding the scrollbar,
 * which would change the layout width. Returns the release; it also releases itself after `maxMs`.
 */
export function holdScroll(maxMs: number): () => void {
  const block = (event: Event): void => {
    if (event instanceof KeyboardEvent && !SCROLL_KEYS.includes(event.key)) return;
    /* A touch scroll that is already under way cannot be cancelled (the launch from the hub's foot starts in one). */
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
  };
  EVENTS.forEach((name) => document.addEventListener(name, block, { capture: true, passive: false }));
  let isHeld = true;
  const release = (): void => {
    if (!isHeld) return;
    isHeld = false;
    EVENTS.forEach((name) => document.removeEventListener(name, block, { capture: true }));
  };
  window.setTimeout(release, maxMs);
  return release;
}

const TOP_PX = 2;
const SETTLE_MS = 900;
/** Brings the page to its top smoothly and resolves when it is there (at once if it already is). */
export function scrollToTop(): Promise<void> {
  if (window.scrollY <= TOP_PX) return Promise.resolve();
  window.scrollTo({ top: 0, behavior: "smooth" });
  const startedAt = performance.now();
  return new Promise((resolve) => {
    const check = (): void => {
      if (window.scrollY <= TOP_PX || performance.now() - startedAt > SETTLE_MS) {
        window.scrollTo(0, 0);
        resolve();
        return;
      }
      requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });
}
