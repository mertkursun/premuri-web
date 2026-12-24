import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IDLE_TIMEOUT_MS, IDLE_WARNING_MS, useIdleTimeout } from "../auth/useIdleTimeout";

beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-23T09:00:00Z") }));
afterEach(() => vi.useRealTimers());

describe("useIdleTimeout", () => {
  it("is 30 minutes with a 60-second warning", () => {
    expect(IDLE_TIMEOUT_MS).toBe(30 * 60 * 1000);
    expect(IDLE_WARNING_MS).toBe(60 * 1000);
  });

  it("warns, then signs out once", () => {
    const onTimeout = vi.fn();
    const { result } = renderHook(() => useIdleTimeout({ isEnabled: true, onTimeout }));
    act(() => vi.advanceTimersByTime(IDLE_TIMEOUT_MS - IDLE_WARNING_MS + 1000));
    expect(result.current.isWarning).toBe(true);
    expect(onTimeout).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(IDLE_WARNING_MS + 5000));
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it("restarts the clock on activity and on keepAlive", () => {
    const onTimeout = vi.fn();
    const { result } = renderHook(() => useIdleTimeout({ isEnabled: true, onTimeout }));
    act(() => vi.advanceTimersByTime(20 * 60 * 1000));
    act(() => window.dispatchEvent(new KeyboardEvent("keydown")));
    act(() => vi.advanceTimersByTime(20 * 60 * 1000));
    expect(result.current.isWarning).toBe(false);
    act(() => vi.advanceTimersByTime(9 * 60 * 1000 + 30_000));
    expect(result.current.isWarning).toBe(true);
    act(() => result.current.keepAlive());
    expect(result.current.isWarning).toBe(false);
    expect(onTimeout).not.toHaveBeenCalled();
  });

  it("does nothing while disabled", () => {
    const onTimeout = vi.fn();
    renderHook(() => useIdleTimeout({ isEnabled: false, onTimeout }));
    act(() => vi.advanceTimersByTime(IDLE_TIMEOUT_MS * 2));
    expect(onTimeout).not.toHaveBeenCalled();
  });

  /* A sleeping computer runs no timers: only the clock moves on. */
  const sleep = (ms: number) => vi.setSystemTime(Date.now() + ms);

  it.each(["pointermove", "keydown", "pointerdown", "scroll"])("signs out when a %s comes before the timer after waking", (name) => {
    const onTimeout = vi.fn();
    renderHook(() => useIdleTimeout({ isEnabled: true, onTimeout }));
    sleep(IDLE_TIMEOUT_MS + 1000);
    act(() => void window.dispatchEvent(new Event(name)));
    expect(onTimeout).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(5000));
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it("signs out on focus and on visibilitychange after waking", () => {
    for (const [target, name] of [[window, "focus"], [document, "visibilitychange"]] as const) {
      const onTimeout = vi.fn();
      const hook = renderHook(() => useIdleTimeout({ isEnabled: true, onTimeout }));
      sleep(IDLE_TIMEOUT_MS);
      act(() => void target.dispatchEvent(new Event(name)));
      expect(onTimeout).toHaveBeenCalledTimes(1);
      hook.unmount();
    }
  });

  it("does not let the dialog's button revive a session that ran out while asleep", () => {
    const onTimeout = vi.fn();
    const { result } = renderHook(() => useIdleTimeout({ isEnabled: true, onTimeout }));
    act(() => vi.advanceTimersByTime(IDLE_TIMEOUT_MS - 30_000));
    expect(result.current.isWarning).toBe(true);
    sleep(60_000);
    act(() => result.current.keepAlive());
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it("warns instead of quietly extending when input comes in the last minute after waking", () => {
    const onTimeout = vi.fn();
    const { result } = renderHook(() => useIdleTimeout({ isEnabled: true, onTimeout }));
    sleep(IDLE_TIMEOUT_MS - 30_000);
    act(() => void window.dispatchEvent(new Event("pointermove")));
    expect(result.current.isWarning).toBe(true);
    expect(onTimeout).not.toHaveBeenCalled();
  });
});
