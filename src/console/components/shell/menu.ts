import {
  Activity,
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  LayoutDashboard,
  Receipt,
  Scale,
  ScrollText,
  Settings,
  Shield,
  Siren,
  UserRound,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { PATHS } from "../../routes/paths";
import { CONSOLE_ROLES, type ConsoleRole } from "../../types/org";

export type MenuSection = "operations" | "management";

export interface MenuItem {
  id: string;
  /** Key under `console:menu.items`. */
  labelKey: string;
  href: string;
  icon: LucideIcon;
  section: MenuSection;
  roles: readonly ConsoleRole[];
}

const ALL = CONSOLE_ROLES;
const OWNER_MANAGER: readonly ConsoleRole[] = ["owner", "manager"];
const OWNER: readonly ConsoleRole[] = ["owner"];

/** The rail, in order (DESIGN-CONSOLE §8.4; roles from ENTERPRISE-PRD §2.1 and §4.1). */
export const MENU: readonly MenuItem[] = [
  { id: "overview", labelKey: "overview", href: PATHS.home, icon: LayoutDashboard, section: "operations", roles: ALL },
  { id: "alerts", labelKey: "alerts", href: PATHS.alerts, icon: Siren, section: "operations", roles: ALL },
  { id: "patients", labelKey: "patients", href: `${PATHS.home}?view=manage`, icon: UserRound, section: "operations", roles: ALL },
  { id: "schedule", labelKey: "schedule", href: PATHS.schedule, icon: CalendarDays, section: "operations", roles: ALL },
  { id: "visits", labelKey: "visits", href: PATHS.visits, icon: ClipboardCheck, section: "operations", roles: ALL },
  { id: "staff", labelKey: "staff", href: PATHS.staff, icon: Users, section: "management", roles: OWNER_MANAGER },
  { id: "staffLoad", labelKey: "staffLoad", href: PATHS.staffLoad, icon: Scale, section: "management", roles: OWNER_MANAGER },
  { id: "teams", labelKey: "teams", href: PATHS.teams, icon: UsersRound, section: "management", roles: ALL },
  { id: "consent", labelKey: "consent", href: `${PATHS.home}?view=consent`, icon: Shield, section: "management", roles: ALL },
  { id: "reports", labelKey: "reports", href: PATHS.reports, icon: ChartColumn, section: "management", roles: ALL },
  { id: "audit", labelKey: "audit", href: PATHS.audit, icon: ScrollText, section: "management", roles: OWNER_MANAGER },
  { id: "billing", labelKey: "billing", href: PATHS.billing, icon: Receipt, section: "management", roles: OWNER },
  { id: "settings", labelKey: "settings", href: PATHS.settings, icon: Settings, section: "management", roles: ALL },
];

export const menuForRole = (role: ConsoleRole): MenuItem[] => MENU.filter((item) => item.roles.includes(role));

/** Who may open a console page (route guard); pages that are not in the rail are listed here as well. */
export interface PageAccess {
  match: (path: string) => boolean;
  roles: readonly ConsoleRole[];
  /** Key under `console:menu.items` for the page title. */
  titleKey: string;
  icon: LucideIcon;
}

const under = (base: string) => (path: string) => path === base || path.startsWith(`${base}/`);

export const PAGES: readonly PageAccess[] = [
  { match: (p) => p === PATHS.patientsNew, roles: ALL, titleKey: "patientsNew", icon: UserRound },
  { match: under(PATHS.patients), roles: ALL, titleKey: "patientDetail", icon: UserRound },
  { match: under(PATHS.alerts), roles: ALL, titleKey: "alerts", icon: Siren },
  { match: (p) => p === PATHS.staffAssign, roles: OWNER_MANAGER, titleKey: "staffAssign", icon: Users },
  { match: (p) => p === PATHS.staffLoad, roles: OWNER_MANAGER, titleKey: "staffLoad", icon: Scale },
  { match: under(PATHS.teams), roles: ALL, titleKey: "teams", icon: UsersRound },
  { match: under(PATHS.staff), roles: OWNER_MANAGER, titleKey: "staff", icon: Users },
  { match: under(PATHS.schedule), roles: ALL, titleKey: "schedule", icon: CalendarDays },
  { match: under(PATHS.visits), roles: ALL, titleKey: "visits", icon: ClipboardCheck },
  { match: under(PATHS.reports), roles: ALL, titleKey: "reports", icon: ChartColumn },
  { match: under(PATHS.audit), roles: OWNER_MANAGER, titleKey: "audit", icon: ScrollText },
  { match: under(PATHS.billing), roles: OWNER, titleKey: "billing", icon: Receipt },
  { match: under(PATHS.settings), roles: ALL, titleKey: "settings", icon: Settings },
  { match: (p) => p === PATHS.home, roles: ALL, titleKey: "overview", icon: LayoutDashboard },
];

/** The page a path belongs to; unknown console paths fall back to an "activity" page record that every role may see. */
export function pageFor(path: string): PageAccess {
  return PAGES.find((page) => page.match(path)) ?? { match: () => true, roles: ALL, titleKey: "notFound", icon: Activity };
}

export const canOpen = (path: string, role: ConsoleRole): boolean => pageFor(path).roles.includes(role);

/**
 * The item a location belongs to: query views (`?view=`) first; patient pages belong to "patients" (a view of the
 * overview); otherwise the longest matching path, where the overview matches only itself.
 */
export function activeItemId(items: readonly MenuItem[], path: string, view: string | null): string | null {
  const has = (id: string) => items.some((item) => item.id === id);
  const byView = view ? items.find((item) => item.href.endsWith(`?view=${view}`)) : undefined;
  if (byView) return byView.id;
  if ((path === PATHS.patients || path.startsWith(`${PATHS.patients}/`)) && has("patients")) return "patients";
  const plain = items.filter((item) => !item.href.includes("?"));
  const matches = plain.filter((item) => path === item.href || (item.href !== PATHS.home && path.startsWith(`${item.href}/`)));
  return [...matches].sort((a, b) => b.href.length - a.href.length)[0]?.id ?? null;
}
