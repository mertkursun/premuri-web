import { useSyncExternalStore } from "react";

/** One confirmation line that survives a page change ("… erişimi kapatıldı" on the list after leaving the detail). */
export interface FlashAction { label: string; onAction: () => void }
export interface Flash { text: string; action: FlashAction | null }
let message: Flash | null = null;
let timer: number | undefined;
const listeners = new Set<() => void>();
const FLASH_MS = 8000;

/** A line with an action stays until it is used, closed or replaced (WCAG 2.2.1). */
function set(next: Flash | null): void {
  message = next;
  window.clearTimeout(timer);
  if (next && !next.action) timer = window.setTimeout(() => set(null), FLASH_MS);
  listeners.forEach((listener) => listener());
}

export const showFlash = (text: string, action: FlashAction | null = null): void => set({ text, action });
export const clearFlash = (): void => set(null);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useFlash = (): Flash | null => useSyncExternalStore(subscribe, () => message, () => null);
