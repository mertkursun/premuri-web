import { useEffect, useState } from "react";

const SHOW_AFTER_MS = 220;

/** True 220 ms after mount (DESIGN-CONSOLE §13.9): a fast answer never shows the spinner. */
export function useDelayed(): boolean {
  const [isShown, setIsShown] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setIsShown(true), SHOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return isShown;
}
