import { useState } from "react";
import { isRange, presetRange, type DayRange, type RangePreset } from "../lib/dateRange";

/** The chosen range. While a custom range is half typed, the last complete one stays in use. */
export function useDayRange(today: string, initial: Exclude<RangePreset, "custom">) {
  const [preset, setPreset] = useState<RangePreset>(initial);
  const [draft, setDraft] = useState<DayRange>(() => presetRange(initial, today));
  const [used, setUsed] = useState<DayRange>(draft);
  const apply = (next: DayRange) => {
    setDraft(next);
    if (isRange(next)) setUsed(next);
  };
  const choose = (next: RangePreset) => {
    setPreset(next);
    if (next !== "custom") apply(presetRange(next, today));
  };
  return { preset, draft, range: used, isValid: isRange(draft), choose, apply, reset: () => choose(initial), isInitial: preset === initial };
}
export type DayRangeState = ReturnType<typeof useDayRange>;
