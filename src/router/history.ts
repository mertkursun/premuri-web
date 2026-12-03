import { useEffect, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

const snapshot = (): string => window.location.pathname.replace(/\/+$/, "") || "/";

export function usePath(): string {
  return useSyncExternalStore(subscribe, snapshot, () => "/");
}

export function navigate(to: string): void {
  if (to === window.location.pathname + window.location.hash) return;
  window.history.pushState({}, "", to);
  listeners.forEach((listener) => listener());
}

/** Scrolls to top on a path change, or to the anchor when the URL carries a hash. */
export function useScrollReset(path: string): void {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    const target = id ? document.getElementById(id) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [path]);
}

