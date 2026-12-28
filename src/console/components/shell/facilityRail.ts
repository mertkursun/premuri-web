import type { LucideIcon } from "lucide-react";
import { facilityMenuFor, GATED_MENU_IDS, type FacilityPageId } from "../../routes/facilityPaths";
import { PATHS } from "../../routes/paths";
import type { ConsoleRole } from "../../types/org";
import { facilityIcon } from "../facility/icons";
import { activeItemId, MENU, menuForRole } from "./menu";

/** Headings of the rail; each has a text under `console:shell`. */
export type RailSectionId = "operations" | "planning" | "management";
export interface RailEntry {
  id: string;
  /** Full key in the `console` namespace. */
  labelKey: string;
  href: string;
  icon: LucideIcon;
}
export interface RailSection { id: RailSectionId; items: RailEntry[] }

/** Home-care pages a facility without home-care patients has no use for: out of its rail, still pages when typed. */
export const HOME_CARE_ONLY_IDS: readonly string[] = ["overview", "patients", "schedule", "visits", "consent"];

/** The rail of an organisation that only runs a facility (DESIGN-CARE-HOME §2.1), in order. `alerts` is the shared page. */
const OPERATIONS: readonly (FacilityPageId | "alerts")[] = ["board", "alerts", "incidents", "residents", "beds", "meds", "orders", "controlled", "care", "handover", "wristbands", "visitors"];
const PLANNING: readonly FacilityPageId[] = ["roster", "duty", "unitStaff"];

/** Three groups in the facility's own words. Who sees an item is what the two menus it is made of already say. */
export function facilityRail(role: ConsoleRole, open: readonly FacilityPageId[] = []): RailSection[] {
  const shared = menuForRole(role).filter((item) => !HOME_CARE_ONLY_IDS.includes(item.id));
  const pages = facilityMenuFor(role, open);
  const sharedEntry = (id: string): RailEntry[] => shared.filter((item) => item.id === id).map((item) => ({ id: item.id, labelKey: `menu.items.${item.labelKey}`, href: item.href, icon: item.icon }));
  const pageEntry = (id: string): RailEntry[] => pages.filter((page) => page.id === id).map((page) => ({ id: page.id, labelKey: page.titleKey, href: page.path, icon: facilityIcon(page.id) }));
  return [
    { id: "operations", items: OPERATIONS.flatMap((id) => (id === "alerts" ? sharedEntry(id) : pageEntry(id))) },
    { id: "planning", items: PLANNING.flatMap(pageEntry) },
    /* A switched-on feature's own page (assessment forms) is set up by who manages the facility. */
    { id: "management", items: [...shared.filter((item) => item.section === "management").flatMap((item) => sharedEntry(item.id)), ...GATED_MENU_IDS.flatMap(pageEntry)] },
  ];
}

/** A care group's own page (`/console/patients/<id>`): where a resident's records and consent open. Not the list, not "new". */
const isGroupPage = (path: string): boolean => path.startsWith(`${PATHS.patients}/`) && path !== PATHS.patientsNew;

/** The longest matching address wins (`/console/staff/units` is the unit staff, not the staff list); a resident's records belong to the residents. */
export function activeRailId(sections: readonly RailSection[], path: string): string | null {
  const items = sections.flatMap((section) => section.items);
  if (isGroupPage(path) && items.some((item) => item.id === "residents")) return "residents";
  const matches = items.filter((item) => path === item.href || path.startsWith(`${item.href}/`));
  return [...matches].sort((a, b) => b.href.length - a.href.length)[0]?.id ?? null;
}

/**
 * A home-care page (the groups list, a new care group, the shift plan, visits, the consent view) opened by its address.
 * The bare home address is not one: an organisation without home-care patients is sent from it to the facility board.
 * Neither is a care group's own page: there every group is a resident's.
 */
export function isHomeCarePlace(path: string, view: string | null): boolean {
  if ((path === PATHS.home && view === null) || isGroupPage(path)) return false;
  const id = activeItemId(MENU, path, view);
  return id !== null && HOME_CARE_ONLY_IDS.includes(id);
}
