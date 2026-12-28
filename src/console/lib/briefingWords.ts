import type { TFunction } from "i18next";
import type { BriefingRow, BriefingSection } from "./briefingModel";

/** "Nursing home" says "not seen" where a care home says "care gap". */
export const itemKey = (row: Pick<BriefingRow, "code" | "kind">): string => `briefing.item.${row.code === "care_gap" && row.kind === "rest_home" ? "care_gap_rest" : row.code}`;

export function sectionTitle(t: TFunction<"consoleAi", undefined>, section: Pick<BriefingSection, "kind" | "name">): string {
  if (section.kind === "home") return t("briefing.homeSection");
  return t(section.kind === "rest_home" ? "briefing.restHome" : "briefing.careCenter", { name: section.name });
}
