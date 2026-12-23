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
});
