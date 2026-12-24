import { useSyncExternalStore, type MouseEvent } from "react";

/**
 * The console's view of the address: path plus query. It rides on the site's history (pushState) and announces every
 * change as a popstate event, which the site's own router (src/router/history.ts) also listens to.
 */
function subscribe(listener: () => void): () => void {
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
}

const snapshot = (): string => `${window.location.pathname.replace(/\/+$/, "") || "/"}${window.location.search}`;

export interface ConsoleLocation {
  path: string;
  query: URLSearchParams;
  /** Path + query, for `next` parameters. */
  href: string;
}

export function useConsoleLocation(): ConsoleLocation {
  const href = useSyncExternalStore(subscribe, snapshot, () => "/console");
  const index = href.indexOf("?");
  const path = index === -1 ? href : href.slice(0, index);
  return { path, query: new URLSearchParams(index === -1 ? "" : href.slice(index)), href };
}

/** Asked before every in-console navigation; false keeps the page (unsaved settings). */
let leaveGuard: (() => boolean) | null = null;
export function setLeaveGuard(guard: (() => boolean) | null): void {
  leaveGuard = guard;
}

export function goTo(to: string, options: { replace?: boolean } = {}): void {
  const current = window.location.pathname + window.location.search;
  if (to === current) return;
  if (leaveGuard && !leaveGuard()) return;
  if (options.replace) window.history.replaceState({}, "", to);
  else window.history.pushState({}, "", to);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/** Click handler for in-app links: plain left clicks navigate in place, modified clicks keep the browser's behaviour. */
export function onLinkClick(event: MouseEvent<HTMLAnchorElement>, to: string): void {
  const isModified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
  if (event.defaultPrevented || isModified) return;
  event.preventDefault();
  goTo(to);
}
