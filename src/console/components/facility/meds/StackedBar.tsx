import { useTranslation } from "react-i18next";
import type { RoundMainCounts } from "../../../lib/facility/rounds";

/** Drawing order of the slices; the words beside the bar carry the same four numbers. */
const SLICES = ["given", "not_given", "late", "pending"] as const;

/**
 * Four dose states as one bar (DESIGN-CONSOLE-REFRESH §4): given, not given, late, waiting. A picture with a full
 * sentence as its name; every place that draws it also writes the numbers out.
 */
export function StackedBar({ counts, size = "md" }: { counts: RoundMainCounts; size?: "md" | "lg" }) {
  const { t } = useTranslation("console");
  const label = t("facility.meds.rounds.barLabel", { given: counts.given, notGiven: counts.not_given, pending: counts.pending, late: counts.late });
  return (
    <div className="pc-stackbar" data-size={size} role="img" aria-label={label}>
      {SLICES.map((id) => (counts[id] > 0 ? <i key={id} data-state={id} style={{ flexGrow: counts[id] }} /> : null))}
    </div>
  );
}
