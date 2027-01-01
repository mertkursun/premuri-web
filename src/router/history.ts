import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import { jumpToTop } from "../hooks/useSmoothScroll";
import i18n, { isSiteAddress } from "../i18n";
import { langOfPath, type PageLang } from "../seo/routes";

const listeners = new Set<() => void>();

/* Every page is entered at its top or at its anchor (see useScrollReset), also by the back button; the browser's own restoring would fight that. */
if (typeof window !== "undefined") window.history.scrollRestoration = "manual";

/**
 * On the site the address decides the language. It is set the moment the address changes, before anything draws again, so
 * that no page is ever drawn (or reported) in the language of the address it was reached from.
 */
function syncLang(): void {
  if (!isSiteAddress()) return;
  const lang = langOfPath(window.location.pathname);
  if (i18n.language !== lang) void i18n.changeLanguage(lang);
}
/* Registered before any page subscribes: Back and Forward change the language first. */
if (typeof window !== "undefined") window.addEventListener("popstate", syncLang);

const announce = (): void => {
  syncLang();
  listeners.forEach((listener) => listener());
};

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  window.addEventListener("hashchange", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
    window.removeEventListener("hashchange", listener);
  };
}

const snapshot = (): string => window.location.pathname.replace(/\/+$/, "") || "/";

/** The address as it is, with its language: `/en/privacy`. */
export function usePath(): string {
  return useSyncExternalStore(subscribe, snapshot, () => "/");
}

/** The language the address is in (see src/seo/routes.ts). */
export const useSiteLang = (): PageLang => langOfPath(usePath());

export function navigate(to: string, state: Record<string, unknown> = {}): void {
  if (to === window.location.pathname + window.location.hash) return;
  window.history.pushState(state, "", to);
  announce();
}

/**
 * A story is a state of the home page, not a page: the address never changes. It lives in a history entry of its own (state only), so
 * Back leaves the story for the hub and Forward re-enters it. The entry is dropped on a reload, which therefore lands on the hub.
 */
const STORY_KEY = "story";
const storyOf = (state: unknown): string | null => {
  const value = typeof state === "object" && state !== null ? (state as Record<string, unknown>)[STORY_KEY] : null;
  return typeof value === "string" ? value : null;
};
if (typeof window !== "undefined" && storyOf(window.history.state)) window.history.replaceState({}, "", window.location.href);

/** The story that is open (an id), or null. */
export function useStory(): string | null {
  return useSyncExternalStore(subscribe, () => storyOf(window.history.state), () => null);
}
/** A closed story leaves its history entry behind as a spare hub entry; the next story takes that entry over instead of adding one. */
const SPARE_KEY = "spare";
const isSpare = (state: unknown): boolean => typeof state === "object" && state !== null && (state as Record<string, unknown>)[SPARE_KEY] === true;

export function openStory(id: string): void {
  if (storyOf(window.history.state) === id) return;
  const write = isSpare(window.history.state) ? "replaceState" : "pushState";
  window.history[write]({ [STORY_KEY]: id }, "", window.location.href);
  listeners.forEach((listener) => listener());
}
/**
 * Back to the hub, without travelling in the history: the story's entry becomes a spare hub entry. So closing twice (Esc, Esc) or
 * closing and then pressing Back can never step past the hub: the first is a no-op, the second lands on the hub entry under it.
 */
export function closeStory(): void {
  if (!storyOf(window.history.state)) return;
  window.history.replaceState({ [SPARE_KEY]: true }, "", window.location.href);
  listeners.forEach((listener) => listener());
}

/** Replaces the address (no new history entry) when the current path is one of `from`. */
export function useRedirect(from: readonly string[], to: string): void {
  const path = usePath();
  useEffect(() => {
    if (!from.includes(path)) return;
    window.history.replaceState({}, "", to);
    announce();
  }, [path, from, to]);
}

/** Scrolls to top on a path change, or to the anchor when the URL carries a hash. */
export function useScrollReset(path: string): void {
  /* Before the paint: a page must never show for a frame at the scroll position of the one it replaced. */
  useLayoutEffect(() => {
    const id = window.location.hash.slice(1);
    const target = id ? document.getElementById(id) : null;
    if (target) target.scrollIntoView();
    else jumpToTop();
  }, [path]);
}

