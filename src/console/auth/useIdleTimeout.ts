import { useCallback, useEffect, useRef, useState } from "react";

/** PRD §13: the console signs out after 30 minutes without input; DESIGN-CONSOLE §8.0 warns 60 seconds before. */
export const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
export const IDLE_WARNING_MS = 60 * 1000;
const CHECK_INTERVAL_MS = 1000;
/* Pointer moves fire constantly; one mark per second is plenty to decide about a 30-minute window. */
const ACTIVITY_THROTTLE_MS = 1000;
const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"] as const;

interface IdleOptions {
  isEnabled: boolean;
  onTimeout: () => void;
  timeoutMs?: number;
  warningMs?: number;
}

export interface IdleState {
  /** True during the last `warningMs` before the timeout. */
  isWarning: boolean;
  /** Whole seconds left until sign-out (meaningful while `isWarning`). */
  secondsLeft: number;
  /** "Oturumu sürdür": counts as activity. */
  keepAlive: () => void;
}

/**
 * Tracks input on the page and calls `onTimeout` once after `timeoutMs` of silence. Wall-clock based, so a sleeping laptop
 * or a background tab that throttles timers still signs out on its first tick after waking. While the warning shows, only
 * `keepAlive` (the dialog's button) extends the session: moving the mouse over the dialog does not.
 */
export function useIdleTimeout({ isEnabled, onTimeout, timeoutMs = IDLE_TIMEOUT_MS, warningMs = IDLE_WARNING_MS }: IdleOptions): IdleState {
  const lastActivity = useRef(0);
  const isWarningRef = useRef(false);
  const hasFired = useRef(false);
  const onTimeoutRef = useRef(onTimeout);
  const [isWarning, setIsWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(warningMs / 1000));

  useEffect(() => {
    onTimeoutRef.current = onTimeout;
  }, [onTimeout]);

  const keepAlive = useCallback(() => {
    lastActivity.current = Date.now();
    isWarningRef.current = false;
    setIsWarning(false);
  }, []);

  useEffect(() => {
    if (!isEnabled) return undefined;
    lastActivity.current = Date.now();
    hasFired.current = false;
    let lastMark = 0;
    const mark = () => {
      const now = Date.now();
      if (isWarningRef.current || now - lastMark < ACTIVITY_THROTTLE_MS) return;
      lastMark = now;
      lastActivity.current = now;
    };
    const tick = () => {
      const left = timeoutMs - (Date.now() - lastActivity.current);
      if (left <= 0) {
        if (hasFired.current) return;
        hasFired.current = true;
        onTimeoutRef.current();
        return;
      }
      const shouldWarn = left <= warningMs;
      if (shouldWarn !== isWarningRef.current) {
        isWarningRef.current = shouldWarn;
        setIsWarning(shouldWarn);
      }
      if (shouldWarn) setSecondsLeft(Math.ceil(left / 1000));
    };
    ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, mark, { passive: true, capture: true }));
    document.addEventListener("visibilitychange", tick);
    const timer = window.setInterval(tick, CHECK_INTERVAL_MS);
    return () => {
      ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, mark, { capture: true }));
      document.removeEventListener("visibilitychange", tick);
      window.clearInterval(timer);
    };
  }, [isEnabled, timeoutMs, warningMs]);

  return { isWarning, secondsLeft, keepAlive };
}
