import { useCallback, useEffect, useRef, useState } from "react";

/**
 * The hub's scroll gate (wheel and trackpad only). At the top of the page the first scroll gesture does not move the page: it is
 * absorbed and the arrow answers (one or two beats); the arrow is then lit and the next gesture scrolls as usual. Keys, touch, the
 * scrollbar and focus are never held, and nothing is held for longer than `maxMs`.
 *
 * With `onPass` the gate leads somewhere else than down the page (into a story): the first gesture is absorbed and handed straight
 * to `onPass` (no arming beat); if `onPass` only arrives after the gate is lit, the next gesture is handed to it. It answers whether it took the gesture; if it did, the page stays put until the hub is replaced or `onPass` is withdrawn.
 */
const GATE = {
  /** The page counts as at its top within this many pixels. */
  top: 2,
  /** A gesture is absorbed for at least this long. */
  armMs: 600,
  /** A pause this long between wheel events is the end of a gesture (trackpad momentum sends them without a pause). */
  gapMs: 110,
  /** However long the momentum runs, the gate lets go after this. */
  maxMs: 1800,
  /** Coming back from a story: its last scroll's momentum is swallowed for this long, without counting as a gesture. */
  quietMs: 900,
  quietMaxMs: 2200,
  /** Past this the visitor has left the top; coming back closes the gate again. */
  awayPx: 48,
} as const;

export type GateState = "rest" | "arming" | "armed";
type Phase = GateState | "passed";
interface Gate { state: GateState; beat: number; open: () => void }

export function useScrollGate(isEnabled: boolean, isReturning: boolean, onPass: (() => boolean) | null = null): Gate {
  const [state, setState] = useState<GateState>("rest");
  const [beat, setBeat] = useState(0);
  const now = useRef({ phase: "rest" as Phase, startedAt: 0, lastAt: 0, beats: 0, quietUntil: 0, quietCap: 0, wasAway: false, timer: 0 });

  const pass = useRef(onPass);
  useEffect(() => { pass.current = onPass; }, [onPass]);

  const open = useCallback(() => {
    window.clearTimeout(now.current.timer);
    now.current.phase = "armed";
    setState("armed");
  }, []);

  useEffect(() => {
    if (!isEnabled) return undefined;
    const gate = now.current;
    const mountedAt = performance.now();
    Object.assign(gate, { phase: "rest", beats: 0, wasAway: false, quietUntil: isReturning ? mountedAt + GATE.quietMs : 0, quietCap: mountedAt + GATE.quietMaxMs });
    const absorb = (event: WheelEvent): void => {
      event.preventDefault();
      event.stopPropagation();
    };
    const onWheel = (event: WheelEvent): void => {
      if (event.ctrlKey || window.scrollY > GATE.top) return;
      const time = performance.now();
      if (time < gate.quietUntil) {
        /* Momentum keeps the quiet window open, up to its cap. */
        gate.quietUntil = Math.min(gate.quietCap, Math.max(gate.quietUntil, time + GATE.gapMs));
        absorb(event);
        return;
      }
      if (event.deltaY <= 0 || gate.phase === "armed" || gate.phase === "passed") return;
      if (gate.phase === "rest" && pass.current) {
        /* The gate leads into a story: the very first gesture goes there. Refused (the hub is busy): absorbed, the next one asks again. */
        absorb(event);
        if (pass.current()) {
          gate.phase = "passed";
          setState("armed");
        }
        return;
      }
      if (gate.phase === "rest") {
        Object.assign(gate, { phase: "arming", startedAt: time, lastAt: time, beats: 1 });
        setState("arming");
        setBeat((count) => count + 1);
        /* Lit when the gesture has been answered, whether or not another one follows. */
        gate.timer = window.setTimeout(open, GATE.armMs);
        absorb(event);
        return;
      }
      const [elapsed, gap] = [time - gate.startedAt, time - gate.lastAt];
      gate.lastAt = time;
      if (elapsed >= GATE.maxMs) return open();
      /* A second gesture inside the arming time gets the second beat. */
      if (gap >= GATE.gapMs && gate.beats < 2) {
        gate.beats += 1;
        setBeat((count) => count + 1);
      }
      absorb(event);
    };
    /* The arming time has passed but the same gesture's momentum is still coming: it is absorbed until it pauses. */
    const onWheelArmed = (event: WheelEvent): void => {
      if (event.ctrlKey || window.scrollY > GATE.top || event.deltaY <= 0) return;
      /* Handed on: the page waits for what the gesture started. */
      if (gate.phase === "passed") return pass.current ? absorb(event) : undefined;
      if (gate.phase !== "armed" || (gate.startedAt === 0 && !pass.current)) return;
      const time = performance.now();
      const isSameGesture = gate.startedAt !== 0 && time - gate.lastAt < GATE.gapMs && time - gate.startedAt < GATE.maxMs;
      if (isSameGesture) {
        gate.lastAt = time;
        absorb(event);
        return;
      }
      if (!pass.current) {
        Object.assign(gate, { lastAt: 0, startedAt: 0 });
        return;
      }
      /* A new gesture at the lit gate: it goes where the gate leads. Refused (the hub is busy): its momentum is absorbed, the next one asks again. */
      absorb(event);
      if (pass.current()) gate.phase = "passed";
      else Object.assign(gate, { lastAt: time, startedAt: time });
    };
    const onScroll = (): void => {
      if (window.scrollY > GATE.awayPx) gate.wasAway = true;
      if (!gate.wasAway || window.scrollY > GATE.top) return;
      /* Back at the top: the gate is closed again. */
      window.clearTimeout(gate.timer);
      Object.assign(gate, { phase: "rest", beats: 0, wasAway: false, startedAt: 0 });
      setState("rest");
    };
    const options = { capture: true, passive: false } as const;
    document.addEventListener("wheel", onWheelArmed, options);
    document.addEventListener("wheel", onWheel, options);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(gate.timer);
      document.removeEventListener("wheel", onWheelArmed, { capture: true });
      document.removeEventListener("wheel", onWheel, { capture: true });
      window.removeEventListener("scroll", onScroll);
    };
  }, [isEnabled, isReturning, open]);

  return { state, beat, open };
}
