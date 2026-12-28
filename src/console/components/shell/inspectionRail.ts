import { ListChecks } from "lucide-react";
import { INSPECTION_PATH } from "../../routes/inspectionPath";
import { CONSOLE_ROLES } from "../../types/org";
import type { RailSection } from "./facilityRail";
import type { MenuItem } from "./menu";

export const INSPECTION_ITEM: MenuItem = { id: "inspection", labelKey: "inspection", href: INSPECTION_PATH, icon: ListChecks, section: "management", roles: CONSOLE_ROLES };

/** "Audit readiness" above "Reports", for all three console roles; only while the server has it switched on. */
export function withInspection(sections: readonly RailSection[]): RailSection[] {
  const entry = { id: INSPECTION_ITEM.id, labelKey: `menu.items.${INSPECTION_ITEM.labelKey}`, href: INSPECTION_ITEM.href, icon: INSPECTION_ITEM.icon };
  return sections.map((section) => {
    if (section.id !== "management") return section;
    const at = section.items.findIndex((item) => item.id === "reports");
    const before = at < 0 ? section.items.length : at;
    return { ...section, items: [...section.items.slice(0, before), entry, ...section.items.slice(before)] };
  });
}
