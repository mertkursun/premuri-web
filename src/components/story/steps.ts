import type { ScreenKey } from "../phone/registry";

export interface StoryStep {
  id: "dose" | "measure" | "visit" | "night";
  /** Clock hour (0-24) the dial shows when this step is active. */
  hour: number;
  screen: ScreenKey;
}

export const STEPS: readonly StoryStep[] = [
  { id: "dose", hour: 8, screen: "homeCare" },
  { id: "measure", hour: 13, screen: "vitals" },
  { id: "visit", hour: 19, screen: "visit" },
  { id: "night", hour: 23.67, screen: "sos" },
];

/** Scroll progress at which the active step changes. */
const THRESHOLDS = [0.18, 0.43, 0.68] as const;

export function stepFor(progress: number): number {
  const index = THRESHOLDS.findIndex((limit) => progress < limit);
  return index === -1 ? THRESHOLDS.length : index;
}

export const formatHour = (hour: number): string => {
  const total = Math.round(hour * 60);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};
