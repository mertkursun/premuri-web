import { CONSOLE_ROLES, type ConsoleRole } from "../types/org";
import { CONSOLE_BASE } from "./paths";

/**
 * Addresses of facility mode (DESIGN-CARE-HOME §2.1). Not part of `PATHS`: these pages exist only for an organisation
 * in facility mode, and no role "opens" them otherwise.
 */
export const FACILITY_PATHS = {
  board: `${CONSOLE_BASE}/facility`,
  beds: `${CONSOLE_BASE}/facility/beds`,
  structure: `${CONSOLE_BASE}/facility/structure`,
  settings: `${CONSOLE_BASE}/facility/settings`,
  residents: `${CONSOLE_BASE}/residents`,
  admit: `${CONSOLE_BASE}/residents/admit`,
  roster: `${CONSOLE_BASE}/roster`,
  duty: `${CONSOLE_BASE}/duty`,
  unitStaff: `${CONSOLE_BASE}/staff/units`,
  /* Faz B (DESIGN-CARE-HOME §6.3, §6.9). */
  meds: `${CONSOLE_BASE}/meds`,
  orders: `${CONSOLE_BASE}/meds/orders`,
  controlled: `${CONSOLE_BASE}/meds/controlled`,
  wristbands: `${CONSOLE_BASE}/residents/wristbands`,
  handover: `${CONSOLE_BASE}/handover`,
  /* Gaps plan 2 (ENTERPRISE-GAPS-2-PLAN §3–§6). */
  incidents: `${CONSOLE_BASE}/incidents`,
  care: `${CONSOLE_BASE}/care`,
  visitors: `${CONSOLE_BASE}/visitors`,
  medsPrint: `${CONSOLE_BASE}/meds/print`,
  /* Gaps plan 2B (CARE-HOME-API §13.8): the facility's own assessment forms. */
  assessmentForms: `${CONSOLE_BASE}/facility/assessments`,
} as const;
export type FacilityPageId = keyof typeof FACILITY_PATHS;

const ALL = CONSOLE_ROLES;
const OWNER_MANAGER: readonly ConsoleRole[] = ["owner", "manager"];

export interface FacilityPage {
  id: FacilityPageId;
  path: string;
  roles: readonly ConsoleRole[];
  /** Full key in the `console` namespace. */
  titleKey: string;
  /** Shown in the rail. */
  isInMenu: boolean;
}
const page = (id: FacilityPageId, roles: readonly ConsoleRole[], isInMenu: boolean): FacilityPage => ({ id, path: FACILITY_PATHS[id], roles, titleKey: `facility.menu.${id}`, isInMenu });

/** Who may open which facility page (CARE-HOME-API §2–§5: structure and admission are for owner and manager). */
export const FACILITY_PAGES: readonly FacilityPage[] = [
  page("board", ALL, true),
  page("residents", ALL, true),
  page("beds", ALL, true),
  page("roster", ALL, true),
  page("duty", ALL, true),
  page("unitStaff", ALL, true),
  page("structure", OWNER_MANAGER, false),
  page("settings", OWNER_MANAGER, false),
  page("admit", OWNER_MANAGER, false),
  /* Read by every console role in scope (CARE-HOME-API §11.11); what a caller may write, the server's answer says. */
  page("meds", ALL, true),
  page("orders", ALL, true),
  page("controlled", ALL, true),
  page("handover", ALL, true),
  page("wristbands", ALL, true),
  /* Every console role reads them in scope (CARE-HOME-API §12); closing an incident is the server's answer (`can_close`). */
  page("incidents", ALL, true),
  page("care", ALL, true),
  page("visitors", ALL, true),
  page("medsPrint", ALL, false),
  /* In the rail only while the facility's switch is on: `GATED_MENU_IDS` and the rail ask the server. */
  page("assessmentForms", OWNER_MANAGER, true),
];

export const facilityPageFor = (path: string): FacilityPage | null => FACILITY_PAGES.find((item) => item.path === path) ?? null;
export const isFacilityPath = (path: string): boolean => facilityPageFor(path) !== null;
/** Menu pages that are shown only when the server says their feature is switched on. */
export const GATED_MENU_IDS: readonly FacilityPageId[] = ["assessmentForms"];
/** The rail pages of a role. A gated page is in the list only when its id is in `open`. */
export const facilityMenuFor = (role: ConsoleRole, open: readonly FacilityPageId[] = []): FacilityPage[] =>
  FACILITY_PAGES.filter((item) => item.isInMenu && item.roles.includes(role) && (!GATED_MENU_IDS.includes(item.id) || open.includes(item.id)));
