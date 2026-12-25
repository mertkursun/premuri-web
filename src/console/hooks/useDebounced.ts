import { useEffect, useState } from "react";

/** The value once it has stood still for `delayMs`: a live region then speaks the end of a burst, not every step of it. */
export function useDebounced<T>(value: T, delayMs: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}
