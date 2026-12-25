import { useCallback, useState } from "react";

const STORAGE_KEY = "pc.rail";

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "collapsed";
  } catch {
    return false;
  }
}

/** The wide-screen rail folded to icons: the user's choice, remembered in this browser (`pc.rail`). */
export function useRailCollapsed(): { isCollapsed: boolean; toggleCollapsed: () => void } {
  const [isCollapsed, setIsCollapsed] = useState(readCollapsed);
  const toggleCollapsed = useCallback(() => {
    setIsCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "collapsed" : "open");
      } catch {
        // Private mode: the choice lasts for this visit only.
      }
      return next;
    });
  }, []);
  return { isCollapsed, toggleCollapsed };
}
