import { useSyncExternalStore } from "react";

/** Per-browser display choices (DESIGN-CONSOLE §8.16 Görünüm). Nothing personal is stored. */
export type Density = "comfortable" | "compact";
export interface DisplayPreferences { density: Density; hasShortcuts: boolean }

const STORAGE_KEY = "pc.display";
const DEFAULTS: DisplayPreferences = { density: "comfortable", hasShortcuts: true };
const listeners = new Set<() => void>();

function read(): DisplayPreferences {
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null");
    if (typeof raw !== "object" || raw === null) return DEFAULTS;
    const value = raw as Record<string, unknown>;
    return { density: value.density === "compact" ? "compact" : "comfortable", hasShortcuts: value.hasShortcuts !== false };
  } catch {
    return DEFAULTS;
  }
}

let current: DisplayPreferences | null = null;
const snapshot = (): DisplayPreferences => (current ??= read());

export function setDisplayPreferences(patch: Partial<DisplayPreferences>): void {
  current = { ...snapshot(), ...patch };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    /* The choice then lasts for this page only. */
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useDisplayPreferences = (): DisplayPreferences => useSyncExternalStore(subscribe, snapshot, () => DEFAULTS);
