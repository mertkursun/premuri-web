import { Check } from "lucide-react";
import type { ReactNode } from "react";

/** An on / off filter beside the other filters (DESIGN-CONSOLE §14.3): pressed state for assistive technology, a check mark for the eye. */
export function FilterChip({ isOn, onChange, children }: { isOn: boolean; onChange: (isOn: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" className="pc-filterchip" aria-pressed={isOn} onClick={() => onChange(!isOn)}>
      {isOn ? <Check size={14} aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
