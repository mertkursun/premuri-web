import { useSyncExternalStore } from "react";

/** The panel's few addresses need no router package: the History API is enough. */
const CHANGE = "admin:navigate";

const subscribe = (notify: () => void) => {
  window.addEventListener("popstate", notify);
  window.addEventListener(CHANGE, notify);
  return () => {
    window.removeEventListener("popstate", notify);
    window.removeEventListener(CHANGE, notify);
  };
};

export function navigate(to: string) {
  window.history.pushState(null, "", to);
  window.dispatchEvent(new Event(CHANGE));
}

export function useLocationParts() {
  const href = useSyncExternalStore(subscribe, () => `${window.location.pathname}${window.location.search}`);
  const [path = "/", search = ""] = href.split("?");
  return { path, query: new URLSearchParams(search) };
}
