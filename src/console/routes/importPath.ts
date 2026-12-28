import { FileUp } from "lucide-react";
import type { PageAccess } from "../components/shell/menu";
import type { ImportKind } from "../services/importContract";
import { FACILITY_PATHS } from "./facilityPaths";
import { CONSOLE_BASE, PATHS, withQuery } from "./paths";

/**
 * The list import (CONSOLE-IMPORT-PLAN §3). Not one of `PATHS`: while the server's switch is off the address is no page,
 * exactly as before.
 */
export const IMPORT_PATH = `${CONSOLE_BASE}/import`;
export type ImportFor = "home" | "facility";

/** `/console/import?kind=…`, with the facility it is about and, for a list of relatives, whose relatives they are. */
export const importHref = (kind: ImportKind, about: { facility?: string | null; for?: ImportFor | null } = {}): string => withQuery(IMPORT_PATH, { kind, for: about.for, facility: about.facility });

export const IMPORT_PAGE: PageAccess = { match: (path) => path === IMPORT_PATH, roles: ["owner", "manager"], titleKey: "import", icon: FileUp };

/** The rail item that stays lit: the list the import fills. */
export function importRailPath(path: string, query: URLSearchParams): { path: string; view: string | null } {
  if (path !== IMPORT_PATH) return { path, view: query.get("view") };
  const kind = query.get("kind");
  if (kind === "structure") return { path: FACILITY_PATHS.beds, view: null };
  if (kind === "residents" || (kind === "contacts" && query.get("for") === "facility")) return { path: FACILITY_PATHS.residents, view: null };
  if (kind === "staff") return { path: PATHS.staff, view: null };
  return kind === "patients" || kind === "contacts" ? { path: PATHS.home, view: "manage" } : { path, view: null };
}
